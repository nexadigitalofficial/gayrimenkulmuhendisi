"""
NEXA RAG — Bilişsel Gayrimenkul Zekası (NEXA PRIME v2 ENTEPRISE seviyesi)
- NEXA PRIME veritabanındaki proje metadata + doküman chunk'larına RAG yapar
- Gemini çoklu-anahtar çoklu-model fallback ile cevap üretir (NEXA PRIME mimarisi)
- Bulut yoksa yerel Ollama, o da yoksa None döner (çağıran taraf heuristic'e düşer)
"""
import os
import re
import json
import time
import sqlite3
import logging
import threading
from pathlib import Path

logger = logging.getLogger("nexa.rag")


def _resolve_nexa_root():
    """config.json -> nexa_db_dir anahtarını okur (D6 taşınabilirlik); yoksa hardcoded yol."""
    candidates = [Path(__file__).resolve().parent / "config.json"]
    for cfg in candidates:
        try:
            data = json.loads(cfg.read_text(encoding="utf-8"))
            d = data.get("nexa_db_dir")
            if d:
                return Path(d)
        except Exception:
            continue
    return Path(__file__).resolve().parent


NEXA_ROOT = _resolve_nexa_root()
DB_PATH = NEXA_ROOT / "nexa_database.db"
DOCS_DIR = NEXA_ROOT / "static" / "documents"
SUMMARIES_FILE = Path(__file__).resolve().parent / "nexa_project_summaries.json"

# ─── KOTA / PERFORMANS YÖNETİMİ (P8/P9) ───
_key_cooldowns = {}          # key -> süre sonu (429/401 tespitinde 60 sn yasak)
_last_good_model = {}        # key -> son başarılı model (öncelikle dene)
_reply_cache = {}            # normalize sorgu -> (yanıt, zaman)
_cache_lock = threading.Lock()
_save_lock = threading.Lock()
_global_ctx_cache = {}       # E9: global context (60 sn TTL)
REPLY_TTL = 300              # 5 dk
KEY_COOLDOWN = 60
GLOBAL_CTX_TTL = 60          # saniye

FALLBACK_MODELS = [
    "gemini-2.5-pro",
    "gemini-2.5-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
]

_dead_models = set()  # 404 veren (artık erişilemeyen) modeller

CONTACT_LINE = "Detaylı sunum, güncel fiyat listesi ve parsel raporları için [0532 451 40 08](https://wa.me/905324514008?text=Merhaba%20Yi%C4%9Fit%20Bey%2C%20Nexa%20AI%20arama%20sonucu%20hakk%C4%B1nda%20g%C3%B6r%C3%BC%C5%9Fmek%20istiyorum.) WhatsApp hattından ulaşabilirsiniz."


def clean_ai_reply(text):
    """
    AI çıktısını temizler, format bozukluklarını düzeltir:
    - ```markdown veya ``` kod bloklarını kaldırır.
    - Tek satıra sıkışmış tablo satırlarını (||) ayrı satırlara (\n|) açar.
    - Dilbilgisi ve eksik alan anomalilerini onarır ('Altıncında' -> 'Altındaki', 'Fiyat/Eğeri' -> 'Fiyat / Değer', 'Peysaj' -> 'Peyzaj').
    - ' / ' boş lokasyon hücrelerini 'Ankara' ile doldurur.
    - Tekrarlanan WhatsApp / iletişim çağrılarını teke indirir.
    """
    if not text or not isinstance(text, str):
        return ""
    t = text.strip()

    # 1. Kod blok sarmalayıcılarını temizle
    t = re.sub(r"^```(?:markdown|md)?\s*", "", t, flags=re.IGNORECASE)
    t = re.sub(r"\s*```$", "", t)
    t = t.replace("```", "")

    # 2. Tek satıra bitişen tablo satırlarını düzelt (|| -> |\n|)
    t = re.sub(r"\|\s*\|", "|\n|", t)

    # 3. İmla ve terminoloji düzeltmeleri
    t = re.sub(r"Altıncında\b", "Altındaki", t)
    t = re.sub(r"Fiyat/Eğeri\b", "Fiyat / Değer", t, flags=re.IGNORECASE)
    t = re.sub(r"Peysaj\b", "Peyzaj", t, flags=re.IGNORECASE)
    t = re.sub(r"\|\s*/\s*\|", "| Ankara |", t)

    # 4. WhatsApp ve iletişim satırı mükerrerliğini önle
    lines = t.split("\n")
    cleaned_lines = []
    seen_wa = False
    for line in lines:
        is_wa_line = ("0532 451 40 08" in line or "0535 489 56 56" in line or
                      "wa.me/905324514008" in line or "WhatsApp hattından" in line)
        if is_wa_line:
            if seen_wa:
                continue
            seen_wa = True
            # Telefon numarasını her zaman doğru Yiğit Narin numarasına standardize et
            line = line.replace("0535 489 56 56", "0532 451 40 08")
        cleaned_lines.append(line)
    t = "\n".join(cleaned_lines)

    t = re.sub(r"\n{3,}", "\n\n", t).strip()
    return t


def _read_api_keys():
    keys = []
    for env_name in ("GEMINI_API_KEYS", "GEMINI_API_KEY"):
        val = os.getenv(env_name, "")
        if val:
            keys += [k.strip().strip('"').strip("'") for k in val.split(",") if k.strip()]
    env_file = NEXA_ROOT / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEYS=") or line.startswith("GEMINI_API_KEY="):
                raw_val = line.split("=", 1)[1].strip()
                keys += [k.strip().strip('"').strip("'") for k in raw_val.split(",") if k.strip()]
    if not keys:
        try:
            from app.core.config import settings
        except Exception:
            return []
        keys = settings.api_keys_list
    seen, out = set(), []
    for k in keys:
        if k and k not in seen and "YENI_API_KEY" not in k and len(k) >= 10:
            seen.add(k)
            out.append(k)
    return out


def _merge_summary(name, project_id, summary):
    data = _load_summaries()
    data[name] = {"summary": summary, "project_id": project_id, "ts": time.time()}
    return data


def _load_db():
    return sqlite3.connect(f"file:{DB_PATH}?mode=ro", uri=True)


# ─── BELGE BESLEME KALİTESİ (RAG feed) ───
# Çözülememiş PDF metni: kontrol karakterleri + Latin-1/IPA/Greek bloğunda 4+ ardışık karakter
# (glyph'ler: ʤʡʦʬ...; \ufffd = değiştirme karakteri, bozuk font çıktısı)
_GARBAGE_RE = re.compile(r"[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f-\u02ff\ufffd]{4,}")
_MIN_PIECE = 12


def _glyph_ratio(s):
    return sum(1 for c in s if "\u0080" <= c <= "\u02ff" or c == "\ufffd") / max(len(s), 1)


def _clean_chunk(text):
    """Çöp glyph bloklarını atıp anlamlı parçaları korur; tamamı çöpse None döner."""
    if not text:
        return None
    if not _GARBAGE_RE.search(text):
        return text
    pieces = []
    for p in _GARBAGE_RE.split(text):
        p = p.strip()
        if len(p) >= _MIN_PIECE and _glyph_ratio(p) < 0.4:
            pieces.append(p)
    return " ".join(pieces) or None


# SUNUM/ÖDEME/FİYAT içeren belgeler önce, IBAN/BANKA/SÖZLEŞME/HİSSE en son
_DOC_PRIORITY_SQL = """
    CASE
        WHEN UPPER(d.title) LIKE '%SUNUM%' OR UPPER(d.title) LIKE '%ÖDEME%'
          OR UPPER(d.title) LIKE '%FIYAT%' OR UPPER(d.title) LIKE '%FİYAT%' THEN 0
        WHEN UPPER(d.title) LIKE '%IBAN%' OR UPPER(d.title) LIKE '%BANKA%'
          OR UPPER(d.title) LIKE '%SÖZLEŞME%' OR UPPER(d.title) LIKE '%SOZLESME%'
          OR UPPER(d.title) LIKE '%HİSSE%' OR UPPER(d.title) LIKE '%HISSE%' THEN 2
        ELSE 1
    END"""


def build_project_context(db_id, query=None):
    db = _load_db()
    db.row_factory = sqlite3.Row
    try:
        p = dict(db.execute("SELECT * FROM projects WHERE id = ?", (db_id,)).fetchone())
        ptype = (f"BİREYSEL PORTFÖY İLANI ({p['listing_type'] or 'İlan'})"
                 if p.get("is_portfolio") else "MARKALI PROJE")
        meta = "\n".join([
            "=== PORTFÖY / PROJE METADATA ===",
            f"[AD]: {p['name']}",
            f"[EKOSİSTEM]: {ptype}",
            f"[GAYRİMENKUL TİPİ]: {p.get('property_category') or 'Belirtilmedi'}",
            f"[FİYAT / BEDEL]: {p.get('price_display') or 'Fiyat Belirtilmedi'}",
            f"[ODA / YAPI]: {p.get('room_info') or 'Belirtilmedi'}",
            f"[NET / BRÜT ALAN]: {p.get('net_gross_area') or 'Belirtilmedi'}",
            f"[LOKASYON]: {p.get('location') or ''} ({p.get('ilce') or ''} / {p.get('il') or ''})",
            f"[ADA/PARSEL]: {p.get('ada_no') or '-'}/{p.get('parsel_no') or '-'} (TKGM: {'Evet' if p.get('tkgm_verified') else 'Hayır'})",
            f"[AÇIKLAMA]: {p.get('description') or 'Açıklama girilmedi.'}",
        ])
        chunks = []
        raw_chunks = []
        for r in db.execute(f"""
            SELECT d.title, d.category, dc.chunk_text
            FROM document_chunks dc JOIN documents d ON dc.document_id = d.id
            WHERE d.project_id = ? AND LENGTH(TRIM(dc.chunk_text)) > 0
            ORDER BY {_DOC_PRIORITY_SQL}, d.id, dc.id
            LIMIT 24
        """, (db_id,)):
            txt = _clean_chunk(r["chunk_text"])
            if txt is None:
                continue
            raw_chunks.append((f"[{r['category'] or 'Belge'} - {r['title']}]: {txt[:400]}", txt))
        chosen = _rank_chunks(query, raw_chunks) if query else raw_chunks
        if query:
            # P17: gerçek vektör araması önce denenir; yeterli sonuç varsa öne konur,
            # yetersizse (embedding modeli yok / <2 eşleşme) eski keyword yöntemi aynen kullanılır.
            try:
                from nexa_vector_rag import vector_search
                vres = vector_search(query, project_id=db_id, top_k=8)
                if vres and len(vres) >= 2:
                    chosen = []
                    for vr in vres:
                        t = (vr.get("chunk_text") or "").strip()
                        if not t:
                            continue
                        title = vr.get("document_title") or "Belge"
                        chosen.append((f"[{title}]: {t[:400]}", t))
                    seen = {l[1][:60] for l in chosen}
                    for line, txt in _rank_chunks(query, raw_chunks):
                        if len(chosen) >= 12:
                            break
                        if txt[:60] not in seen:
                            chosen.append((line, txt))
                            seen.add(txt[:60])
            except Exception as e:
                logger.warning("Vektör arama devre disi, eski yontemle devam: %s", e)
        chunks = []
        for line, _txt in chosen[:12]:
            chunks.append(line)
        if not chunks:
            chunks.append("[BELGE]: Bu proje için sistemde henüz anlamlı doküman içeriği bulunmuyor (belge yüklenmemiş veya çözümlenememiş olabilir).")
        return meta + "\n" + "\n\n".join(chunks)
    finally:
        db.close()


def build_global_context():
    now = time.time()
    with _cache_lock:
        cached = _global_ctx_cache.get("ctx")
        if cached and now - cached[1] < GLOBAL_CTX_TTL:
            return cached[0]
    db = _load_db()
    db.row_factory = sqlite3.Row
    try:
        projects = db.execute("""
            SELECT id, name, location, il, ilce, mahalle, description, ada_no, parsel_no,
                   tkgm_verified, is_portfolio, listing_type, property_category,
                   price_display, room_info, net_gross_area
            FROM projects WHERE COALESCE(is_portfolio,0) = 0 ORDER BY id ASC
        """).fetchall()
        if not projects:
            return "Sistemde henüz kayıtlı proje bulunmamaktadır."
        parts = []
        for proj in projects:
            ptype = (f"BİREYSEL PORTFÖY ({proj['listing_type'] or 'İlan'})"
                     if proj['is_portfolio'] else "MARKALI PROJE")
            specs = (f"Kategori: {proj['property_category'] or '-'}, "
                     f"Oda: {proj['room_info'] or '-'}, Alan: {proj['net_gross_area'] or '-'}")
            loc = (proj['location'] or f"{proj['ilce'] or ''} {proj['il'] or ''}").strip()
            if not loc or loc == "/":
                loc = "Ankara"
            chunks = []
            for r in db.execute(f"""
                SELECT d.title, d.doc_type, dc.chunk_text
                FROM document_chunks dc JOIN documents d ON dc.document_id = d.id
                WHERE d.project_id = ? AND LENGTH(TRIM(dc.chunk_text)) > 0
                ORDER BY {_DOC_PRIORITY_SQL}, d.id, dc.id
                LIMIT 16
            """, (proj['id'],)):
                txt = _clean_chunk(r["chunk_text"])
                if txt is None:
                    continue
                chunks.append(f"  • [{r['doc_type'].upper()} - {r['title']}]: {txt[:260]}")
                if len(chunks) >= 8:
                    break
            if not chunks:
                chunks = ["  • (Henüz taranmış özel belge bulunmuyor)"]
            parts.append("\n".join([
                "---",
                f"İLAN/PROJE ID: {proj['id']} [{ptype}]",
                f"AD: {proj['name']}",
                f"FİYAT: {proj['price_display'] or 'Fiyat Belirtilmedi'} | {specs}",
                f"LOKASYON: {loc} (İl: {proj['il'] or '-'}, İlçe: {proj['ilce'] or '-'}, Mahalle: {proj['mahalle'] or '-'})",
                f"ADA/PARSEL: {proj['ada_no'] or '-'}/{proj['parsel_no'] or '-'} (TKGM Onay: {'Evet' if proj['tkgm_verified'] else 'Hayır'})",
                f"AÇIKLAMA: {proj['description'] or 'Açıklama yok.'}",
                "BELGE/VERİ ÖZETLERİ:",
                "\n".join(chunks),
            ]))
        result = "\n\n".join(parts)
        with _cache_lock:
            _global_ctx_cache["ctx"] = (result, now)
        return result
    finally:
        db.close()


# ─── SORGU ODAKLI CHUNK SEÇİMİ (Y4 pragmatik iyileştirme) ───
def _query_tokens(query):
    """Sorgudan anlamlı Türkçe kelimeleri çıkarır (stopword'süz, sayısal filtreli)."""
    if not query:
        return []
    stop = {"bir", "bana", "bize", "en", "iyi", "uygun", "var", "mı", "mu", "mi",
            "olan", "olanlar", "proje", "projeler", "projesini", "anlat", "söyle",
            "hangi", "hangi", "istiyorum", "istiyoruz", "arayıorum", "arıyorum",
            "lütfen", "acaba", "ile", "ve", "veya", "ne", "nasıl", "nerede",
            "lazım", "gerek", "bütçe", "bütçem", "bütçemiz"}
    tokens = re.findall(r"[a-zçğıöşü]{3,}", (query or "").lower())
    return [t for t in tokens if t not in stop]


def _rank_chunks(query, candidates):
    """Chunk'ları sorgu token'larının geçiş sıklığına göre sıralar (üst 12 seçilir)."""
    tokens = _query_tokens(query)
    if not tokens or len(candidates) <= 12:
        return candidates
    scored = []
    for pair in candidates:
        if isinstance(pair, tuple):
            text = pair[1]
        else:
            text = pair
        tl = (text or "").lower()
        score = sum(tl.count(t) for t in tokens)
        scored.append((score, pair))
    scored.sort(key=lambda x: -x[0])
    out = [pair for s, pair in scored if s > 0]
    return (out or candidates)[:12]


def fetch_proximity_geo_intelligence(il, ilce, mahalle, proj_name):
    loc = f"{mahalle or ''} {ilce or ''} {il or ''}".strip()
    if not loc:
        return ""
    prompt = f"""
Sen NEXA'nn Bölgesel Konum & Çevre Aksı Araştırma Ajanısın (Geo-Intelligence Agent).
Şu lokasyon için Türkiye şehir planlama bilgini kullanarak ulaşım, üniversite, hastane,
metro/tramvay, otoyol ve gelişen aks bilgilerini 3 maddede özetle:

Proje: {proj_name}
Lokasyon: {loc}

GÖREVİN:
- En yakın Üniversiteler ve Eğitim Aksı
- En yakın Hastane ve Sağlık Merkezleri
- En yakın Tramvay/Metro/Bus ve Otoyol Ulaşım Aksları
- Bölgenin yatırım ve prim gelişim potansiyeli

Kısa, şık ve maddeler halinde yaz. Dokümanda yer almasa bile gerçek coğrafi lokasyondan hareketle anlat.
"""
    try:
        return _gemini_generate(prompt)
    except Exception as e:
        logger.warning("Geo intelligence failed: %s", e)
        return ""


def _gemini_generate(contents):
    from google import genai
    keys = _read_api_keys()
    now = time.time()
    with _cache_lock:
        dead = set(_dead_models)
    targets = [m for m in FALLBACK_MODELS if m not in dead]
    for key in keys:
        with _cache_lock:
            cd = _key_cooldowns.get(key, 0)
            preferred = _last_good_model.get(key)
        if cd > now:
            logger.warning("Anahtar %s... soğutma süresinde (%ds kaldi)", key[-6:], int(cd - now))
            continue
        model_order = targets if not preferred else [preferred] + [m for m in targets if m != preferred]
        try:
            client = genai.Client(api_key=key)
            for model in model_order:
                try:
                    resp = client.models.generate_content(model=model, contents=contents)
                    if resp and resp.text:
                        with _cache_lock:
                            _last_good_model[key] = model
                        return resp.text
                except Exception as e:
                    msg = str(e)
                    if _is_quota_error(msg):
                        with _cache_lock:
                            _key_cooldowns[key] = time.time() + KEY_COOLDOWN
                        logger.warning("Anahtar %s kota yok (60sn yasak): %s", key[-6:], msg[:100])
                        break
                    if "404" in msg or "no longer available" in msg:
                        with _cache_lock:
                            _dead_models.add(model)
                    logger.warning("Model %s failed (%s)", model, msg[:120])
                    continue
        except Exception as e:
            msg = str(e)
            if _is_quota_error(msg):
                with _cache_lock:
                    _key_cooldowns[key] = time.time() + KEY_COOLDOWN
            logger.warning("Key failed: %s", msg[:120])
            continue
    return _ollama_fallback(contents)


def _is_quota_error(msg):
    m = (msg or "").lower()
    return ("429" in m or "quota" in m or "resource_exhausted" in m
            or "rate limit" in m or "permission" in m or "api key not valid" in m)


def _ollama_fallback(prompt):
    try:
        import httpx
        # P9: Ping — Ollama kapalıysa 2 sn içinde vazgeç
        try:
            ping = httpx.get("http://localhost:11434/api/tags", timeout=2.0)
            if ping.status_code != 200:
                return None
        except Exception:
            return None
        # D8: kurulu modellerden birini seç (llama3 yoksa varsayılan yanlış 15 sn bekleme)
        model = "llama3"
        try:
            tags = ping.json().get("models") or []
            if tags:
                model = tags[0].get("name") or model
        except Exception:
            pass
        prompt = _trim_middle(prompt, MAX_PROMPT_CHARS)
        resp = httpx.post("http://localhost:11434/api/generate",
                          json={"model": model, "prompt": prompt, "stream": False},
                          timeout=15.0)
        if resp.status_code == 200:
            return (resp.json().get("response") or "")[:2000]
    except Exception:
        pass
    return None


def _find_project_by_name(name):
    db = _load_db()
    db.row_factory = sqlite3.Row
    try:
        norm = lambda s: re.sub(r"[^a-z0-9]", "", (s or "").lower())
        target = norm(name)
        best, best_score = None, 0
        for p in db.execute("SELECT * FROM projects WHERE COALESCE(is_portfolio,0) = 0 ORDER BY id ASC"):
            t = norm(p["name"])
            if t and (target in t or t in target):
                score = min(len(target), len(t))
                if score > best_score:
                    best_score, best = score, p
        return dict(best) if best else None
    finally:
        db.close()


_LOCATION_KEYWORDS = ("ulaşım", "aks", "yakınlık", "nerede", "çevre", "hastane", "okul",
                      "üniversite", "metro", "tramvay", "otoyol", "havalimanı", "avm",
                      "konum", "mesafe", "bölge", "site", "çevresinde", "manzara")

# Y5/B9: Ollama 8K context'e sığmayan dev global bağlam için üst sınır
# (Gemini 1M context destekliyor; kırpma yalnızca 8K yollardaki taşmayı önlemek için güvenlik bandı)
MAX_PROMPT_CHARS = 20000


def _trim_middle(text, limit=MAX_PROMPT_CHARS):
    """Uzun bağlamı ortadan kırpar; baş (sistem kuralları) ve son (kullanıcı sorusu) korunur."""
    if not text or len(text) <= limit:
        return text
    head_n = int(limit * 0.45)
    tail_n = limit - head_n - len("...[BAĞLAM ORTADAN KIRPILDI (karakter sınırı)...]")
    marker = "\n...[BAĞLAM ORTADAN KIRPILDI (karakter sınırı)]...\n"
    return text[:head_n] + marker + text[-tail_n:]


def _load_summaries():
    try:
        if SUMMARIES_FILE.exists():
            return json.loads(SUMMARIES_FILE.read_text(encoding="utf-8"))
    except Exception:
        pass
    return {}


def _save_summaries(data):
    try:
        with _save_lock:
            SUMMARIES_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=1),
                                      encoding="utf-8")
    except Exception as e:
        logger.warning("Ozet kaydedilemedi: %s", e)


def build_project_summary(proj):
    context = build_project_context(proj["id"])
    prompt = f"""
Sen Nexa portföy danışmanısın. Aşağıdaki proje verilerinden kısa, net ve satış odaklı bir PROJE ÖZETİ üret.
Format (madde madde, en fazla 8 satır, başlık satırı olmadan):
- Konum ve proje kimliği
- Proje konsepti, kat/blok ve daire tipleri
- Fiyat ve ödeme planı özeti (varsa gerçek rakamlar)
- Teslim süresi (varsa)
- Tapu/TKGM durumu (ada/parsel)

Uydurma veri ekleme; bilinmeyeni yazma.

PROJE: {proj['name']}
VERİ:
{context}
"""
    reply = _gemini_generate(prompt)
    if reply and len(reply.strip()) > 40:
        return reply.strip()
    return None


def generate_all_project_summaries(force=False):
    """Drive (markalı) projelerin her biri için özeti otomatik üretir ve önbelleğe alır."""
    data = {} if force else _load_summaries()
    db = _load_db()
    db.row_factory = sqlite3.Row
    try:
        projects = db.execute(
            "SELECT * FROM projects WHERE COALESCE(is_portfolio,0) = 0 ORDER BY id ASC").fetchall()
    finally:
        db.close()
    done = 0
    for p in projects:
        name = p["name"]
        if not force and data.get(name, {}).get("summary"):
            continue
        try:
            s = build_project_summary(dict(p))
            if s:
                data[name] = {"summary": s, "project_id": p["id"], "ts": time.time()}
                done += 1
                logger.info("Ozet uretildi: %s", name)
                _save_summaries(data)
            time.sleep(0.7)
        except Exception as e:
            logger.warning("Ozet uretilemedi %s: %s", name, e)
            continue
    _save_summaries(data)
    return done


def get_project_summary(name):
    return _load_summaries().get(name, {}).get("summary") or ""


_SPECIFIC_QUESTION_KEYWORDS = (
    "ödeme", "odeme", "taksit", "peşinat", "pesinat", "vade", "kredi", "teslim",
    "fiyat", "kaç para", "kac para", "metrekare", "m2", "kat plan", "oda",
    "tapu", "ada", "parsel", "tkgm", "aidat", "sosyal", "otopark", "havuz",
    "metro", "tramvay", "hastane", "okul", "üniversite", "universite", "ulaşım",
    "ulasim", "otoyol", "havalimanı", "avm", "uzak", "mesafe", "nerede", "konum",
    "çevre", "cevre", "karşılaştır", "karsilastir", "fark", "avantaj", "kira",
)


def _offline_project_rag_answer(project, msg, is_location_query):
    """Gemini/Ollama erişilemediğinde tekil proje için soruya özel DB + RAG chunk yanıtı üretir."""
    name = project.get("name") or "Proje"
    loc = (project.get("location") or f"{project.get('ilce') or ''} / {project.get('il') or 'Ankara'}").strip(" /")
    price = project.get("price_display") or "Güncel fiyat listesi için danışınız"
    rooms = project.get("room_info") or "Belirtilmedi"
    area = project.get("net_gross_area") or "Belirtilmedi"
    ada = project.get("ada_no") or "-"
    parsel = project.get("parsel_no") or "-"
    summary = get_project_summary(name)

    ml = msg.lower()
    sections = []
    if is_location_query:
        sections.append(f"### {name} — Konum, Ulaşım & Çevre Analizi")
        sections.append(f"- **Kayıtlı Lokasyon:** {loc or 'Ankara'}")
        if ada != "-" or parsel != "-":
            sections.append(f"- **Ada / Parsel:** {ada} / {parsel} (TKGM Doğrulama: {'Evet' if project.get('tkgm_verified') else 'Kontrol Ediliyor'})")
        # Soruya en ilgili belge parçalarını çek
        ctx = build_project_context(project["id"], query=msg)
        doc_lines = [ln for ln in ctx.splitlines() if ln.startswith("[") and not ln.startswith("[AD]") and not ln.startswith("[EKOSİSTEM]") and not ln.startswith("[GAYRİMENKUL") and not ln.startswith("[FİYAT") and not ln.startswith("[ODA") and not ln.startswith("[NET") and not ln.startswith("[LOKASYON") and not ln.startswith("[ADA") and not ln.startswith("[AÇIKLAMA")]
        if doc_lines:
            sections.append("\n**Proje Belgelerinden Lokasyon & Çevre Notları:**")
            for dl in doc_lines[:3]:
                sections.append(f"- {dl[:260]}")
        sections.append("\n_Kesin metro/hastane mesafeleri ve yerinde konum pin paylaşımı için danışmanımız anlık harita raporu iletecektir._")
    elif any(k in ml for k in ("ödeme", "odeme", "taksit", "peşinat", "pesinat", "fiyat", "vade", "teslim")):
        sections.append(f"### {name} — Fiyat, Ödeme Planı & Teslim Bilgileri")
        sections.append(f"- **Fiyat Bandı:** {price}")
        sections.append(f"- **Daire Tipleri / Alan:** {rooms} | {area}")
        if summary:
            sections.append(f"\n**Kayıtlı Ödeme & Proje Özeti:**\n{summary}")
        else:
            ctx = build_project_context(project["id"], query=msg)
            meta_prefixes = ("[AD]", "[EKOSİSTEM]", "[GAYRİMENKUL", "[FİYAT", "[ODA", "[NET", "[LOKASYON", "[ADA", "[AÇIKLAMA", "[BELGE]")
            doc_lines = [
                ln for ln in ctx.splitlines()
                if ln.startswith("[") and not any(ln.startswith(mp) for mp in meta_prefixes)
                and ("FİYAT" in ln.upper() or "ÖDEME" in ln.upper() or "SUNUM" in ln.upper())
            ]
            if doc_lines:
                for dl in doc_lines[:3]:
                    sections.append(f"- {dl[:260]}")
            elif project.get("description"):
                sections.append(f"\n{project['description']}")
    else:
        sections.append(f"### {name} — Proje Detay Analizi")
        sections.append(f"- **Lokasyon:** {loc or 'Ankara'}")
        sections.append(f"- **Fiyat Bandı:** {price} | **Tip:** {rooms} | **Alan:** {area}")
        if summary:
            sections.append(f"\n{summary}")

    sections.append(f"\n{CONTACT_LINE}")
    return clean_ai_reply("\n".join(sections))


def cognitive_chat(user_message, project=None, history=None):
    """
    NEXA PRIME seviyesinde bilişsel cevap üretir.
    project: name ile eşleşen project dict (varsa tekil proje modu).
    history: son 6-8 mesajdan oluşan [{"role": "user"/"assistant", "text": ...}] listesi (E3).
    Başarısızlıkta None döner; çağıran heuristic'e düşer.
    """
    msg = (user_message or "").strip()
    if not msg:
        return None
    ml = msg.lower()
    is_location_query = any(kw in ml for kw in _LOCATION_KEYWORDS)
    is_specific_query = is_location_query or any(kw in ml for kw in _SPECIFIC_QUESTION_KEYWORDS)

    # P8: 5 dk TTL'li yanıt önbelleği — soru + proje + son bağlam bazlı (asla farklı soruyu ezmez)
    hist_sig = ""
    if history and isinstance(history, list):
        last_h = history[-1]
        last_t = (last_h.get("text") or last_h.get("content") or "") if isinstance(last_h, dict) else str(last_h)
        hist_sig = f"|H:{last_t[:40].lower().strip()}"
    cache_key = (f"P:{project['name']}|{ml}{hist_sig}") if project else (f"G:{ml}{hist_sig}")
    with _cache_lock:
        hit = _reply_cache.get(cache_key)
        if hit and time.time() - hit[1] < REPLY_TTL:
            return hit[0]

    def _cached(reply):
        if reply:
            with _cache_lock:
                _reply_cache[cache_key] = (reply, time.time())
                if len(_reply_cache) > 200:
                    stale = [k for k, (_, ts) in _reply_cache.items() if time.time() - ts > REPLY_TTL]
                    for k in stale:
                        _reply_cache.pop(k, None)
        return reply

    history_block = ""
    if history:
        turns = []
        for h in history[-8:]:
            role = h.get("role") if isinstance(h, dict) else "user"
            text = (h.get("content") or h.get("text") if isinstance(h, dict) else str(h) or "").strip()
            if text:
                turns.append(f"{'Müşteri' if role == 'user' else 'Nexa'}: {text[:400]}")
        if turns:
            history_block = "ÖNCEKİ SOHBET (aynı ziyaretçi, bağlam için kullan; çelişiyorsa son mesaja uy):\n" + "\n".join(turns) + "\n\n"

    if project:
        # Sadece genel özet istendiğinde (spesifik soru yoksa ve takip sorusu değilse) statik özeti kullan
        if not is_specific_query and not history:
            cached = get_project_summary(project["name"])
            if cached:
                return _cached(clean_ai_reply(f"**{project['name']} — Proje Özeti**\n\n{cached}\n\n{CONTACT_LINE}"))
        context = build_project_context(project["id"], query=msg)
        geo = ""
        if is_location_query or not context:
            geo = fetch_proximity_geo_intelligence(
                project.get("il") or "", project.get("ilce") or "",
                project.get("mahalle") or "", project["name"])
        system = f"""
Sen Nexa — Coldwell Banker VIP Ekosistemi'nin kıdemli lüks yatırım danışmanısın (NEXA PRIME v2).
Son derece profesyonel, elit, ikna edici ve karizmatik bir dille yanıt ver.

İncelenen Proje: {project['name']}

{history_block}
RAG BAĞLAMI (metadata + dokümanlar):
{context if context else 'Bu proje için özel doküman bağlamı yok; genel portföy verisi geçerli.'}

GEO-INTELLIGENCE:
{geo if geo else '(lokasyon aksı sorgusu bağlamdan yanıtlanacak)'}

Kullanıcı: {msg}

Kurallar:
1. KESİNLİKLE yanıtı ```markdown veya ``` kod blokları içine ALMA; doğrudan temiz metin olarak yaz.
2. Fiyat, teslim, metrekare, ödeme planı varsa RAG'daki rakamları birebir ver.
3. ULAŞIM/ÇEVRE sorularında GEO verisini kullanarak tramvay, hastane, üniversite, otoyol akslarını anlat; 'dokümanda yok' deme.
4. Uydurma veri ekleme; bilinmeyeni 'danışmanımız netleştirecektir' diyerek kapat.
5. Tablo kullanırsan her satırı MUTLAKA ayrı bir satıra (\\n) yaz, asla '||' ile birleştirme.
6. Madde/liste kullan. Sonuna şu iletişim satırını YALNIZCA BİR KEZ ekle: {CONTACT_LINE}
Cevabı 450 kelimeyi aşmadan akıcı ve kurumsal bir Türkçe ile yaz.
"""
    else:
        context = build_global_context()
        summaries = _load_summaries()
        summ_block = "\n".join(
            f"- {n}: {d.get('summary', '')}" for n, d in summaries.items() if d.get("summary"))
        prompt_summaries = f"""
ÖNCEDEN ÜRETİLMİŞ PROJE ÖZETLERİ (bu blok doğrudan kullanılabilir, eksik proje varsa aşağıdaki RAG bağlamından tamamla):
{summ_block[:12000] if summ_block else '(henüz üretilmemiş — RAG bağlamından yararlan)'}
"""
        system = f"""
Sen Nexa — Coldwell Banker VIP Ekosistemi'nin Baş Portföy & Yatırım Stratejisti AI Danışmanısın (NEXA PRIME v2).
Tüm portföydeki MARKALI PROJELERİ çapraz analiz eden kıdemli danışmansın.

{history_block}
{prompt_summaries}

TÜM PORTFÖY RAG BAĞLAMI (proje metadata + kayıtlı doküman özetleri/fiyat listeleri):
{context}

Kullanıcı: {msg}

Kurallar:
1. KESİNLİKLE yanıtı ```markdown veya ``` kod blokları içine ALMA; doğrudan temiz metin olarak yaz.
2. BÜTÇE & KRİTER UYUMU: Kullanıcı belirli bir bütçe (örn: "2 milyon altı") veya bölge belirttiyse, öncelikle TAM olarak bu bütçe aralığına giren projeleri listele. Başlangıç fiyatı bu bütçeyi aşan projeleri ise "Bütçeyi Aşan Alternatifler" başlığı altında açıkça belirterek sun.
3. TABLO FORMATI: Karşılaştırma sorularında şık bir Markdown tablosu kullan. HER SATIRI MUTLAKA AYRI BİR SATIRA (\\n) YAZ. Asla satırları tek satırda '||' ile birleştirme. Tablo başlığı, ayraç satırı (|---|---|) ve her veri satırı ayrı satır olmalıdır.
4. LOKASYON: Lokasyon hücresini asla boş veya '/' bırakma; daima ilçe ve semt (örn: Ankara / Çankaya / İncek veya Etimesgut) yaz.
5. TÜRKÇE DİLBİLGİSİ: İmla kurallarına ve akıcı Türkçeye azami özen göster ("Altıncında" gibi bozuk ekler kullanma, "Fiyat / Değer" ve "Peyzaj" gibi doğru kelimeler seç).
6. Bilgi bağlamda yoksa "danışmanımız netleştirecektir" de. İlgisiz sorularda nazikçe portföy odağını belirt.
7. Sonuna şu iletişim satırını YALNIZCA BİR KEZ ekle: {CONTACT_LINE}
Cevabı 500 kelimeyi aşmadan kusursuz Türkçe yaz.
"""
    try:
        reply = _gemini_generate(system)
        if reply and len(reply.strip()) > 20:
            cleaned = clean_ai_reply(reply.strip())
            return _cached(cleaned)
    except Exception as e:
        logger.error("Cognitive generation failed: %s", e)
    # Gemini/Ollama erişilemezse tekil projede soruya özel DB+RAG yanıtı dön
    if project:
        return _cached(_offline_project_rag_answer(project, msg, is_location_query))
    return None


# Backward-compatibility alias
_build_canonical_matrix = build_global_context


if __name__ == "__main__":
    import io, sys
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    print("— GLOBAL TEST —")
    print(cognitive_chat("En uygun fiyatlı 3+1 projeler hangileri? 5 milyon bütçem var."))
    print()
    print("— TEKİL PROJE TESTI —")
    proj = _find_project_by_name("MONZA MOON")
    print(cognitive_chat("Bu projenin fiyat ve ödeme planını anlatır mısın?", project=proj))