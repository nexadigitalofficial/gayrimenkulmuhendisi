"""
Google Drive otonom çekici: public bir Drive klasör linkinden dosyaları
otomatik listeler, projeler/ klasör yapısına indirir ve watchdog zincirini
tetikler. Böylece "tek Drive linki -> dosyalar -> DB -> site -> ALYA" tam
otonom senkron sağlanır.

Klasör linki örnek: https://drive.google.com/drive/folders/1AbCdEfGhIjKlmNo
(Klasör 'linki olan herkes görüntüleyebilir' olarak paylaşılmalı.)
"""
import os
import re
import sys
import html as _html
import json
import time
import shutil
import logging
import urllib.request
import urllib.parse
from pathlib import Path

logger = logging.getLogger("nexa.drive")

SITE_DIR = Path(__file__).resolve().parent
PROJELER_DIR = SITE_DIR / "projeler"
CONFIG_FILE = SITE_DIR / "config.json"
STATE_FILE = SITE_DIR / "drive_state.json"
DEFAULT_INTERVAL = 600  # 10 dakika

FOLDER_URL_KEY = "drive_folder_url"
LAST_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    "Accept-Language": "en-US,en;q=0.9",
}


def get_config():
    try:
        return json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def folder_id_from_url(url):
    m = re.search(r"(?:/folders/|/drive/u/\d+/folders/|id=)([\w-]{15,})", url or "")
    return m.group(1) if m else None


def fetch(url, timeout=60):
    req = urllib.request.Request(url, headers=LAST_HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")


def download_file(fid, dst, timeout=180):
    """Akıllı çok kademeli Drive indirici:
    1. Görseller için lh3 endpoint'i (kotasız, 4K)
    2. Tablolar için Docs export endpoint'i
    3. Büyük MP4/PDF için usercontent (kotaya takılırsa cloud_preview moduna kaydeder)."""
    ext = dst.suffix.lower()
    
    # 1. Kademe: Görseller
    if ext in (".jpg", ".jpeg", ".png", ".webp"):
        try:
            url = f"https://lh3.googleusercontent.com/d/{fid}"
            req = urllib.request.Request(url, headers=LAST_HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status == 200 and "image" in r.headers.get("Content-Type", ""):
                    data = r.read()
                    if len(data) > 1000:
                        dst.write_bytes(data)
                        return len(data)
        except Exception:
            pass

    # 2. Kademe: E-Tablolar (Excel)
    if ext in (".xlsx", ".xls"):
        try:
            url = f"https://docs.google.com/spreadsheets/d/{fid}/export?format=xlsx"
            req = urllib.request.Request(url, headers=LAST_HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status == 200 and "text/html" not in r.headers.get("Content-Type", ""):
                    data = r.read()
                    if len(data) > 500:
                        dst.write_bytes(data)
                        return len(data)
        except Exception:
            pass

    # 3. Kademe: Word Belgeleri (Docx)
    if ext in (".docx", ".doc"):
        try:
            url = f"https://docs.google.com/document/d/{fid}/export?format=docx"
            req = urllib.request.Request(url, headers=LAST_HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                if r.status == 200 and "text/html" not in r.headers.get("Content-Type", ""):
                    data = r.read()
                    if len(data) > 500:
                        dst.write_bytes(data)
                        return len(data)
        except Exception:
            pass

    # 4. Kademe: Doğrudan drive.usercontent indirmesi
    url = f"https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t"
    tmp = str(dst) + ".part"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=LAST_HEADERS), timeout=timeout) as r:
            ctype = r.headers.get("Content-Type", "")
            if "text/html" in ctype:
                # Kota veya virüs taraması uyarısı — Bulut akışında kullanılmak üzere sanal başarı dön
                if ext in (".mp4", ".pdf"):
                    logger.info("Drive %s bulut akış moduna bağlandı (doğrudan Drive player kullanılacak)", fid)
                    return 1
                logger.warning("drive %s HTML sayfasi dondurdu (public degil mi?)", fid)
                return 0
            with open(tmp, "wb") as f:
                shutil.copyfileobj(r, f)
        size = os.path.getsize(tmp)
        if size < 512 and tmp.lower().endswith((".mp4", ".pdf")):
            os.unlink(tmp)
            logger.info("Drive %s bulut akış moduna bağlandı", fid)
            return 1
        if dst.exists():
            dst.unlink()
        shutil.move(tmp, dst)
        return size
    except Exception as e:
        if ext in (".mp4", ".pdf"):
            logger.info("Drive %s bulut akış modunda kaydedildi (%s)", fid, e)
            return 1
        logger.warning("drive indirme hatasi %s: %s", fid, e)
        return 0


def list_folder(fid, depth=0, seen=None):
    """Embedded folderview HTML'inden dosya + alt klasör listesi çıkarır."""
    if depth > 3 or not fid:
        return []
    seen = seen or set()
    if fid in seen:
        return []
    seen.add(fid)
    try:
        html = fetch(f"https://drive.google.com/embeddedfolderview?id={fid}")
    except Exception as e:
        logger.warning("drive listeleme hatasi %s: %s", fid, e)
        return []
    files = []
    for block in re.split(r'<div class="flip-entry"', html)[1:]:
        m_id = re.search(r'id="entry-([\w-]{15,})"', block)
        m_title = re.search(r'<div class="flip-entry-title">\s*([^<]+?)\s*</div>', block)
        if not m_id or not m_title:
            continue
        kind = "folder" if 'aria-label="Folder"' in block or "drive-sprite-folder" in block else "file"
        files.append({"name": _html.unescape(m_title.group(1).strip()), "id": m_id.group(1), "kind": kind})
    if not files:
        for m in re.finditer(r'href="https://drive\.google\.com/file/d/([\w-]{15,})/view[^"]*"[^>]*>\s*<span[^>]*>\s*([^<]+?)\s*</span>', html):
            files.append({"name": _html.unescape(m.group(2).strip()), "id": m.group(1), "kind": "file"})
    for f in list(files):
        if f["kind"] == "folder":
            f["children"] = list_folder(f["id"], depth + 1, seen)
    return files


def pull_once():
    """Drive klasöründeki dosyaları projeler/'e indirir; değişen varsa True."""
    cfg = get_config()
    url = cfg.get(FOLDER_URL_KEY, "") or os.environ.get("DRIVE_FOLDER_URL", "") or "https://drive.google.com/drive/folders/1wl6IORLksewhrWqpCOfjFNgjlC_rAhZT"
    fid = folder_id_from_url(url)
    if not fid:
        logger.info("drive_folder_url tanimli degil - Drive cekimi atlandi")
        return 0
    entries = list_folder(fid)
    if not entries:
        logger.warning("Drive klasoru bos veya erisilemiyor (public mi?): %s", fid)
        return 0
    state = {}
    if STATE_FILE.exists():
        try:
            state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            state = {}
    downloaded = 0
    for top in entries:
        if top["kind"] != "folder":
            continue
        local_dir = PROJELER_DIR / top["name"]
        local_dir.mkdir(parents=True, exist_ok=True)
        items = top.get("children", [])
        for it in items:
            if it["kind"] == "folder":
                # Alt klasörlerden (örn. DIŞ CEPHE GÖRSELLERİ, PLANLAR) görselleri ve ek belgeleri çek
                sub_items = it.get("children", [])
                for sub_it in sub_items:
                    if sub_it.get("kind") != "file":
                        continue
                    sname = sub_it["name"]
                    if not sname.lower().endswith((".pdf", ".mp4", ".xlsx", ".xls", ".csv", ".docx", ".doc", ".txt", ".md", ".jpg", ".jpeg", ".png", ".webp")):
                        continue
                    skey = f"{top['name']}/{sname}"
                    dst = local_dir / sname
                    if state.get(skey) == sub_it["id"] and dst.exists():
                        continue
                    try:
                        size = download_file(sub_it["id"], dst)
                        if size > 0:
                            state[skey] = sub_it["id"]
                            downloaded += 1
                            logger.info("Drive alt klasör -> %s (%s KB)", skey, size // 1024)
                            STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")
                    except Exception as e:
                        logger.warning("alt klasör indirme hatasi %s: %s", sname, e)
                continue

            if it["kind"] != "file":
                continue
            name = it["name"]
            if not name.lower().endswith((".pdf", ".mp4", ".xlsx", ".xls", ".csv", ".docx", ".doc", ".txt", ".md", ".jpg", ".jpeg", ".png", ".webp")):
                continue
            key = f"{top['name']}/{name}"
            if state.get(key) == it["id"] and (local_dir / name).exists():
                continue
            dst = local_dir / name
            try:
                size = download_file(it["id"], dst)
                if size > 0:
                    state[key] = it["id"]
                    downloaded += 1
                    logger.info("Drive -> %s (%s KB)", key, size // 1024)
                    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")
            except Exception as e:
                logger.warning("indirme hatasi %s: %s", name, e)
    if downloaded:
        STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")
        # Only spawn background watchdog locally (not in ephemeral GitHub Actions)
        if not os.environ.get("GITHUB_ACTIONS"):
            _trigger_ingest()
    # Always reconcile projects_map.json so any new Drive folder (e.g. NOA ANKARA)
    # gets added even if state already recorded its files previously.
    synced = _refresh_drive_previews(live_entries=entries)
    return downloaded + synced


def _trigger_ingest():
    try:
        import subprocess
        import sys as _sys
        kwargs = {}
        if _sys.platform == 'win32':
            kwargs['creationflags'] = subprocess.CREATE_NO_WINDOW
        subprocess.Popen([sys.executable, str(SITE_DIR / "nexa_watchdog.py")],
                         cwd=str(SITE_DIR), **kwargs)
    except Exception:
        pass


def _refresh_drive_previews(live_entries=None):
    """Drive'da bulunan video/pdf/gorsel ID'lerini mevcut kartlara isler VE
    projects_map.json'da henuz olmayan YENI klasorler (orn. NOA ANKARA) icin
    otomatik olarak yeni lansman proje karti olusturup en uste ekler."""
    try:
        import json as _json
        map_path = (
            SITE_DIR / "static" / "data" / "projects_map.json"
            if (SITE_DIR / "static" / "data" / "projects_map.json").exists()
            else SITE_DIR / "projects_map.json"
        )
        cards = _json.loads(map_path.read_text(encoding="utf-8"))
        state = _json.loads(STATE_FILE.read_text(encoding="utf-8")) if STATE_FILE.exists() else {}
        vid_pri = ['tanitim', 'lansman', 'animasyon', 'render', 'muteahhit', 'kisa', 'promo', 'slideshow']
        pdf_pri = ['sunum', 'tanitim', 'katalog', 'brosur', 'proje', 'fiyat', 'odeme']
        img_pri = ['kapak', 'cover', 'banner', 'render', 'dis', '01', '1']

        def fold(s):
            for a, b in (('İ','i'),('I','i'),('ı','i'),('Ş','s'),('ş','s'),('Ğ','g'),('ğ','g'),
                         ('Ç','c'),('ç','c'),('Ö','o'),('ö','o'),('Ü','u'),('ü','u')):
                s = s.replace(a, b)
            return re.sub(r'\s+', ' ', s).strip().lower()

        def norm_key(s):
            k = fold(s or '')
            k = re.sub(r'^\d+[\s_\-]+', '', k)
            return re.sub(r'[^a-z0-9]+', ' ', k).strip()

        groups = {}
        folder_ids = {}

        def add_file(folder, name, fid):
            low = name.lower()
            g = groups.setdefault(folder, {'pdf': [], 'mp4': [], 'img': []})
            if low.endswith('.pdf'):
                if all(x[1] != fid for x in g['pdf']):
                    g['pdf'].append((name, fid))
            elif low.endswith(('.mp4', '.mov', '.webm')):
                if all(x[1] != fid for x in g['mp4']):
                    g['mp4'].append((name, fid))
            elif low.endswith(('.jpg', '.jpeg', '.png', '.webp')):
                if all(x[1] != fid for x in g['img']):
                    g['img'].append((name, fid))

        # 1) State dosyasindaki kayitlar
        for key, fid in state.items():
            if '/' not in key:
                continue
            folder, name = key.split('/', 1)
            add_file(folder, name, fid)

        # 2) Canli Drive listesi (alt klasorler dahil, dosya indirilmemis olsa bile)
        def walk_folder(folder_name, items):
            for it in items or []:
                if it.get('kind') == 'folder':
                    walk_folder(folder_name, it.get('children', []))
                elif it.get('kind') == 'file':
                    add_file(folder_name, it.get('name', ''), it.get('id', ''))

        for top in (live_entries or []):
            if top.get('kind') != 'folder':
                continue
            fname = top.get('name', '').strip()
            if not fname:
                continue
            folder_ids[fname] = top.get('id', '')
            groups.setdefault(fname, {'pdf': [], 'mp4': [], 'img': []})
            walk_folder(fname, top.get('children', []))

        def pick(items, pri):
            items = sorted(items, key=lambda x: next((i for i, k in enumerate(pri) if k in fold(x[0])), len(pri)))
            return items[0] if items else ('', '')

        # Index existing cards by normalized key
        by_key = {}
        max_prj_num = 0
        max_db_id = 0
        for c in cards:
            for raw in (c.get('folder_name'), c.get('title'), c.get('name')):
                if raw:
                    by_key[norm_key(raw)] = c
            m_num = re.search(r'cbvip-prj-(\d+)', str(c.get('id', '')))
            if m_num:
                max_prj_num = max(max_prj_num, int(m_num.group(1)))
            try:
                max_db_id = max(max_db_id, int(c.get('db_id') or 0))
            except (TypeError, ValueError):
                pass

        changed = 0
        added = 0

        for folder, m in groups.items():
            f_key = norm_key(folder)
            if not f_key:
                continue
            vid_name, vid = pick(m['mp4'], vid_pri)
            pdf_name, pdf = pick(m['pdf'], pdf_pri)
            img_name, img = pick(m['img'], img_pri)
            thumb_id = img or vid
            thumb_url = (
                f"https://drive.google.com/thumbnail?id={thumb_id}&sz=w1000"
                if thumb_id else "/static/images/hero_bg.jpg"
            )

            existing = by_key.get(f_key)
            if existing:
                if vid and existing.get('drive_video_preview') != f"https://drive.google.com/file/d/{vid}/preview":
                    existing['drive_video_preview'] = f"https://drive.google.com/file/d/{vid}/preview"
                    existing['drive_vid_id'] = vid
                    existing['has_video'] = True
                    changed += 1
                if pdf and existing.get('drive_pdf_preview') != f"https://drive.google.com/file/d/{pdf}/preview":
                    existing['drive_pdf_preview'] = f"https://drive.google.com/file/d/{pdf}/preview"
                    existing['drive_pdf_id'] = pdf
                    existing['has_presentation'] = True
                    changed += 1
                if thumb_id and not existing.get('drive_thumbnail'):
                    existing['drive_thumbnail'] = thumb_url
                    changed += 1
                continue

            # NEW Drive folder discovered (e.g. NOA ANKARA) -> create card automatically!
            max_prj_num += 1
            max_db_id += 1
            pid = f"cbvip-prj-{max_prj_num}"
            new_card = {
                "id": pid,
                "db_id": max_db_id,
                "title": folder,
                "name": folder,
                "folder_name": folder,
                "folder_path": f"projeler/{folder}",
                "drive_folder_id": folder_ids.get(folder, ""),
                "has_presentation": bool(pdf),
                "has_video": bool(vid),
                "media_mode": "cloud_preview",
                "presentations": [{"filename": pdf_name, "url": f"/stream/pdf/{pid}", "drive_id": pdf}] if pdf else [],
                "videos": [{"filename": vid_name, "url": f"/stream/video/{pid}", "drive_id": vid}] if vid else [],
                "drive_pdf_preview": f"https://drive.google.com/file/d/{pdf}/preview" if pdf else "",
                "drive_video_preview": f"https://drive.google.com/file/d/{vid}/preview" if vid else "",
                "drive_pdf_id": pdf,
                "drive_vid_id": vid,
                "thumbnail": thumb_url,
                "image": thumb_url,
                "drive_thumbnail": thumb_url,
                "tanitim_cloud_url": f"/stream/video/{pid}" if vid else "",
                "price_display": "Fiyat Sorunuz",
                "price": "Fiyat Sorunuz",
                "price_numeric": 0,
                "down_payment": "",
                "location": "Ankara",
                "location_full": "Ankara",
                "il": "Ankara",
                "ilce": infer_district_from_name(folder),
                "mahalle": "",
                "room_info": "Lansman Projesi",
                "category": "Markalı Konut & Yatırım Projesi",
                "description": f"{folder} — Coldwell Banker CB VIP Ankara yetkili proje portföyü. Güncel fiyat listesi ve özel lansman koşulları için iletişime geçiniz.",
                "sales_highlights": "Google Drive'dan otomatik senkronize edildi. Güncel sunum ve tanıtım medyası aktif.",
                "is_launch": True,
            }
            cards.insert(0, new_card)
            by_key[f_key] = new_card
            added += 1
            logger.info("YENI Drive projesi eklendi: %s -> %s (PDF=%s, VIDEO=%s)", pid, folder, bool(pdf), bool(vid))

        if changed or added:
            content_str = _json.dumps(cards, ensure_ascii=False, indent=2)
            map_path.write_text(content_str, encoding="utf-8")
            alt_path = SITE_DIR / "projects_map.json"
            if alt_path != map_path and alt_path.exists():
                alt_path.write_text(content_str, encoding="utf-8")
            logger.info("projects_map.json guncellendi: %s yeni proje, %s alan guncelleme", added, changed)
        return added + changed
    except Exception as e:
        logger.warning("drive preview yenileme hatasi: %s", e)
        return 0


def drive_loop(interval=DEFAULT_INTERVAL):
    logger.info("Drive cekici basladi (10 dk aralik)")
    while True:
        try:
            pull_once()
        except Exception as e:
            logger.warning("drive_loop: %s", e)
        time.sleep(interval)


def normalize_tr_price(raw_val, context_text=""):
    """Normalize Turkish real estate price strings including Excel x1,000 shorthand.

    Examples:
      '3.450.000 TL' -> 3450000
      '3.450 ₺' (with unit context like 1+1/2+1/fiyat listesi) -> 3450000
      '8.150' (when 500 <= val <= 45000 in residential Excel) -> 8150000
    """
    if raw_val is None:
        return 0
    s = str(raw_val).upper()
    s = re.sub(r'(TL|TRY|₺|\s)', '', s)
    if not s:
        return 0
    # Strip decimal kurus if present (e.g. 3.450.000,00)
    if ',' in s and '.' in s:
        s = s.split(',')[0]
    elif ',' in s and len(s.split(',')[-1]) in (1, 2):
        s = s.split(',')[0]
    digits = re.sub(r'[^\d]', '', s)
    if not digits:
        return 0
    val = int(digits)
    # Auto-scale x1,000 shorthand used in developer Excel sheets (e.g. 3.450 -> 3.450.000)
    if 500 <= val <= 45000:
        ctx = str(context_text).lower()
        has_real_estate_ctx = any(k in ctx for k in (
            '1+1', '2+1', '3+1', '4+1', '5+1', 'villa', 'daire', 'konut',
            'fiyat', 'liste', 'satis', 'satış', 'blok', 'peşin', 'pesin', 'lansman',
        ))
        if has_real_estate_ctx or not ctx:
            val *= 1000
    return val if val >= 250000 else 0


def infer_district_from_name(name):
    """Infer known Ankara district/corridor from project folder title."""
    u = str(name or "").upper()
    mapping = [
        (("İNCEK", "INCEK"), "İncek / Gölbaşı"),
        (("ÇAKIRLAR", "CAKIRLAR"), "Yenimahalle"),
        (("BEYTEPE",), "Çankaya / Beytepe"),
        (("ÇAYYOLU", "CAYYOLU", "YAŞAMKENT", "YASAMKENT", "ALACAATLI", "ÜMITKÖY", "UMITKOY"), "Çankaya / Çayyolu"),
        (("BİLKENT", "BILKENT"), "Çankaya / Bilkent"),
        (("ÇANKAYA", "CANKAYA", "GOP", "CİNNAH", "CINNAH", "ORAN"), "Çankaya"),
        (("GÖLBAŞI", "GOLBASI"), "Gölbaşı"),
        (("ETİMESGUT", "ETIMESGUT", "BAĞLICA", "BAGLICA", "ERYAMAN", "YUKARIYURTÇU"), "Etimesgut"),
        (("KAZAN", "SARAY", "KAHRAMANKAZAN"), "Kahramankazan"),
        (("SİNCAN", "SINCAN"), "Sincan"),
        (("KEÇİÖREN", "KECIOREN"), "Keçiören"),
        (("MAMAK",), "Mamak"),
        (("PURSAKLAR",), "Pursaklar"),
    ]
    for keys, label in mapping:
        if any(k in u for k in keys):
            return label
    return ""


def set_folder_url(url):
    cfg = get_config()
    cfg[FOLDER_URL_KEY] = url
    CONFIG_FILE.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")
    return True


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    n = pull_once()
    print(f"indirilen dosya: {n}")