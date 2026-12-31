#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEXA VIP DAILY PORTFOLIO TRACKER™
===============================================================================
Coldwell Banker VIP (https://coldwellbankervip.sahibinden.com/ekibimiz) için
günlük otonom portföy & danışman değişim takip (Delta Radar) ve bildirim motoru.

Özellikler:
  1. PageSpeed 4-Kategori + data-uid/data-phone + paralel çoklu sayfalama (3x hızlı)
     ile fotoğraflı & fotoğrafsız TÜM CB VIP danışmanlarının ilanlarını çeker.
  2. Günlük snapshot (data/vip_daily_tracker/latest_snapshot.json & history/YYYY-MM-DD.json)
     kaydeder.
  3. Önceki gün / son snapshot ile birebir ilan ID & danışman bazlı diff hesaplar:
       - Toplam portföy sayısı değişimi (+artış / -azalış)
       - Hangi danışmana hangi yeni ilan eklendi (URL + ID + telefon)
       - Hangi danışmandan hangi ilan kalktı/satıldı (URL + ID + telefon)
       - Kadroya yeni katılan veya ayrılan danışmanlar
  4. Değişiklik olduğunda (veya --always-notify ile) Telegram, E-posta (mailer.py),
     WhatsApp Cloud (wa_cloud.py) ve GitHub Actions Summary üzerinden anlık bildirir.
===============================================================================
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
TRACKER_DIR = BASE_DIR / "data" / "vip_daily_tracker"
HISTORY_DIR = TRACKER_DIR / "history"
LATEST_SNAPSHOT_FILE = TRACKER_DIR / "latest_snapshot.json"
LATEST_DIFF_JSON = TRACKER_DIR / "latest_diff_report.json"
LATEST_DIFF_MD = TRACKER_DIR / "latest_diff_report.md"

DEFAULT_OFFICE_URL = "https://coldwellbankervip.sahibinden.com/ekibimiz"


def _load_env_file() -> None:
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def _get_psi_api_key() -> str:
    _load_env_file()
    for key_name in ("PAGESPEED_API_KEY", "GOOGLE_PSI_API_KEY", "PSI_API_KEY"):
        val = (os.environ.get(key_name) or "").strip()
        if val:
            return val
    return ""


def _fetch_psi_json(target_url: str, timeout: int = 75, retries: int = 2) -> Tuple[Optional[Dict[str, Any]], str]:
    """Google PageSpeed Insights API v5 (4 kategori) ile hedef URL'nin JSON çıktısını alır."""
    params = [
        ("url", target_url),
        ("strategy", "mobile"),
        ("category", "performance"),
        ("category", "accessibility"),
        ("category", "best-practices"),
        ("category", "seo"),
    ]
    api_key = _get_psi_api_key()
    if api_key:
        params.append(("key", api_key))
    qs = urllib.parse.urlencode(params)
    endpoint = f"https://www.googleapis.com/pagespeedonline/v5/runPagespeed?{qs}"

    last_err = ""
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(endpoint, headers={"User-Agent": "NEXA-VIP-Tracker/2.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return json.loads(raw), ""
        except Exception as e:
            last_err = str(e)
            if attempt < retries:
                time.sleep(2.5 * (attempt + 1))
    return None, last_err


def _extract_listing_ids_from_psi_text(raw_text: str) -> Dict[str, str]:
    """PSI JSON metninden tüm tekil Sahibinden ilan ID -> detay URL eşleşmelerini çıkarır."""
    cleaned = raw_text.replace("\\u0026", "&").replace("\\u003d", "=").replace("\\/", "/")
    found: Dict[str, str] = {}

    # 1) Doğrudan /ilan/...-<ID>/detay veya /ilan/<ID>/detay
    for m in re.finditer(r"(/ilan/(?:[a-zA-Z0-9_\-]+-)?(\d{8,12})/detay)", cleaned, re.IGNORECASE):
        path, lid = m.group(1), m.group(2)
        if lid not in found or len(path) > len(found[lid]):
            found[lid] = f"https://www.sahibinden.com{path}"

    # 2) Küçük görsel (lthmb_<ID>) fallback
    for m in re.finditer(r"lthmb_(\d{8,12})", cleaned):
        lid = m.group(1)[:10]
        if lid not in found:
            found[lid] = f"https://www.sahibinden.com/ilan/{lid}/detay"

    return found


def _load_known_vip_names() -> Dict[str, str]:
    """data/cb_vip_ekip_linkleri.json varsa user_id/numeric_uid -> Ad Soyad eşlemesini yükler."""
    out: Dict[str, str] = {}
    p = BASE_DIR / "data" / "cb_vip_ekip_linkleri.json"
    if not p.exists():
        return out
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        for a in data.get("advisors", []):
            name = (a.get("name") or "").strip()
            if not name:
                continue
            for k in ("user_id", "numeric_uid", "data_uid"):
                v = str(a.get(k) or "").strip()
                if v:
                    out[v] = name
    except Exception:
        pass
    return out


def _crawl_single_advisor_psi(
    advisor: Dict[str, Any],
    max_pages: int = 8,
) -> Dict[str, Any]:
    """Tek bir danışmanın tüm sayfalarını (pagingOffset=0, 20, 40...) PSI ile çeker."""
    from nexa_office_crawler import build_advisor_paged_url, extract_pagination_offsets_from_text

    uid = str(advisor.get("user_id") or "")
    base_url = advisor.get("url") or ""
    listings: Dict[str, str] = {}
    crawled_offsets = set()
    pending_offsets = [0]
    pages_crawled = 0
    errors: List[str] = []

    while pending_offsets and pages_crawled < max_pages:
        offset = pending_offsets.pop(0)
        if offset in crawled_offsets:
            continue
        crawled_offsets.add(offset)

        page_url = build_advisor_paged_url(base_url, offset=offset)
        psi_data, err = _fetch_psi_json(page_url, timeout=75, retries=1)
        pages_crawled += 1
        if not psi_data:
            errors.append(f"offset={offset}: {err[:120]}")
            break

        raw_txt = json.dumps(psi_data, ensure_ascii=False)
        page_items = _extract_listing_ids_from_psi_text(raw_txt)
        new_count = 0
        for lid, url in page_items.items():
            if lid not in listings:
                listings[lid] = url
                new_count += 1

        discovered = extract_pagination_offsets_from_text(raw_txt, user_id=uid)
        for d_off in discovered:
            if d_off not in crawled_offsets and d_off not in pending_offsets and (d_off // 20) < max_pages:
                pending_offsets.append(d_off)

        next_off = offset + 20
        if new_count >= 15 and next_off not in crawled_offsets and next_off not in pending_offsets:
            if (next_off // 20) < max_pages:
                pending_offsets.append(next_off)
        pending_offsets.sort()

    return {
        "user_id": uid,
        "numeric_uid": advisor.get("numeric_uid") or "",
        "name": advisor.get("name") or "",
        "phone": advisor.get("phone") or "",
        "url": base_url,
        "pages_crawled": pages_crawled,
        "listing_count": len(listings),
        "listings": [{"id": lid, "url": url} for lid, url in sorted(listings.items())],
        "errors": errors,
    }


def scan_office_snapshot(
    office_url: str = DEFAULT_OFFICE_URL,
    max_workers: int = 3,
    max_pages: int = 8,
) -> Dict[str, Any]:
    """Ofisin /ekibimiz sayfasından başlayarak tüm danışmanların canlı portföy anlık görüntüsünü çıkarır."""
    from nexa_office_crawler import (
        extract_userid_links_from_text,
        load_office_advisor_cache,
        normalize_office_ekibimiz_url,
    )

    t0 = time.time()
    office_origin, ekibimiz_url = normalize_office_ekibimiz_url(office_url)
    psi_data, err = _fetch_psi_json(ekibimiz_url, timeout=80, retries=2)
    if not psi_data:
        raise RuntimeError(f"PageSpeed /ekibimiz taraması başarısız: {err}")

    raw_ekip = json.dumps(psi_data, ensure_ascii=False)
    advisors = extract_userid_links_from_text(raw_ekip, office_origin)

    # Bilinen CB VIP danışman adlarıyla zenginleştir + önbellekteki eksikleri koru
    known_names = _load_known_vip_names()
    cached_advisors = load_office_advisor_cache(office_origin)
    for c in cached_advisors:
        if c.get("name"):
            known_names.setdefault(str(c.get("user_id") or ""), c["name"])

    for a in advisors:
        uid = str(a.get("user_id") or "")
        nuid = str(a.get("numeric_uid") or "")
        if not a.get("name"):
            a["name"] = known_names.get(uid) or known_names.get(nuid) or ""

    # Paralel danışman taraması (max_workers=3 -> ~3x daha hızlı)
    crawled_advisors: List[Dict[str, Any]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, min(max_workers, 4))) as pool:
        futs = [pool.submit(_crawl_single_advisor_psi, adv, max_pages) for adv in advisors]
        for fut in concurrent.futures.as_completed(futs):
            try:
                crawled_advisors.append(fut.result())
            except Exception as e:
                print(f"[WARN] Danışman thread hatası: {e}", flush=True)

    # Alias-Dedup: aynı ilan setine sahip mükerrer danışman varsa tekilleştir
    deduped: List[Dict[str, Any]] = []
    seen_sets: List[set] = []
    crawled_advisors.sort(key=lambda x: (-x["listing_count"], x["user_id"]))
    for adv in crawled_advisors:
        id_set = {l["id"] for l in adv["listings"]}
        if id_set and any(len(id_set & prev) / max(len(id_set), 1) >= 0.85 for prev in seen_sets):
            continue
        if id_set:
            seen_sets.append(id_set)
        deduped.append(adv)

    # Global tekil ilan haritası
    all_listings: Dict[str, Dict[str, Any]] = {}
    for adv in deduped:
        adv_label = adv.get("name") or f"Danışman ({adv.get('phone') or adv['user_id'][:10]})"
        for l in adv["listings"]:
            if l["id"] not in all_listings:
                all_listings[l["id"]] = {
                    "id": l["id"],
                    "url": l["url"],
                    "advisor_user_id": adv["user_id"],
                    "advisor_numeric_uid": adv.get("numeric_uid") or "",
                    "advisor_name": adv_label,
                    "advisor_phone": adv.get("phone") or "",
                }

    now_iso = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return {
        "office_origin": office_origin,
        "ekibimiz_url": ekibimiz_url,
        "captured_at": now_iso,
        "date": datetime.now().strftime("%Y-%m-%d"),
        "method": "pagespeed_4cat_parallel",
        "elapsed_seconds": round(time.time() - t0, 1),
        "total_advisors": len(deduped),
        "total_listings": len(all_listings),
        "advisors": deduped,
        "listings_by_id": all_listings,
    }


def compute_portfolio_diff(
    prev_snapshot: Optional[Dict[str, Any]],
    curr_snapshot: Dict[str, Any],
) -> Dict[str, Any]:
    """İki snapshot arasındaki portföy ve danışman değişimlerini (artış/azalış) eksiksiz hesaplar."""
    curr_map = curr_snapshot.get("listings_by_id") or {}
    if not prev_snapshot:
        return {
            "is_baseline": True,
            "has_changes": False,
            "compared_at": curr_snapshot.get("captured_at"),
            "prev_captured_at": None,
            "prev_total_listings": 0,
            "curr_total_listings": len(curr_map),
            "net_delta": 0,
            "added_count": 0,
            "removed_count": 0,
            "added_listings": [],
            "removed_listings": [],
            "prev_total_advisors": 0,
            "curr_total_advisors": curr_snapshot.get("total_advisors", 0),
            "advisor_deltas": [],
            "summary_text": (
                f"CB VIP ilk baz (baseline) kaydı oluşturuldu: "
                f"{curr_snapshot.get('total_advisors', 0)} danışman, {len(curr_map)} aktif portföy."
            ),
        }

    prev_map = prev_snapshot.get("listings_by_id") or {}
    prev_ids = set(prev_map.keys())
    curr_ids = set(curr_map.keys())

    added_ids = sorted(curr_ids - prev_ids)
    removed_ids = sorted(prev_ids - curr_ids)

    added_listings = [curr_map[lid] for lid in added_ids]
    removed_listings = [prev_map[lid] for lid in removed_ids]

    # Danışman bazlı artış/azalış
    prev_adv = {a["user_id"]: a for a in (prev_snapshot.get("advisors") or [])}
    curr_adv = {a["user_id"]: a for a in (curr_snapshot.get("advisors") or [])}
    advisor_deltas = []
    for uid in sorted(set(prev_adv.keys()) | set(curr_adv.keys())):
        pa = prev_adv.get(uid)
        ca = curr_adv.get(uid)
        p_cnt = pa["listing_count"] if pa else 0
        c_cnt = ca["listing_count"] if ca else 0
        if p_cnt != c_cnt or (pa is None) or (ca is None):
            ref = ca or pa
            advisor_deltas.append({
                "user_id": uid,
                "name": ref.get("name") or f"Danışman ({ref.get('phone') or uid[:10]})",
                "phone": ref.get("phone") or "",
                "prev_count": p_cnt,
                "curr_count": c_cnt,
                "delta": c_cnt - p_cnt,
                "status": "new_advisor" if pa is None else ("left_advisor" if ca is None else "changed"),
            })
    advisor_deltas.sort(key=lambda x: (-abs(x["delta"]), x["name"]))

    net_delta = len(curr_ids) - len(prev_ids)
    has_changes = bool(added_listings or removed_listings or advisor_deltas)
    sign = "+" if net_delta > 0 else ""

    if not has_changes:
        summary = (
            f"CB VIP Günlük Takip ({curr_snapshot.get('date')}): Değişiklik yok — "
            f"{curr_snapshot.get('total_advisors', 0)} danışman, {len(curr_ids)} aktif portföy."
        )
    else:
        summary = (
            f"CB VIP Portföy Değişimi ({curr_snapshot.get('date')}): "
            f"{len(prev_ids)} -> {len(curr_ids)} ({sign}{net_delta}) | "
            f"+{len(added_listings)} Yeni İlan, -{len(removed_listings)} Kalkan İlan"
        )

    return {
        "is_baseline": False,
        "has_changes": has_changes,
        "compared_at": curr_snapshot.get("captured_at"),
        "prev_captured_at": prev_snapshot.get("captured_at"),
        "prev_total_listings": len(prev_ids),
        "curr_total_listings": len(curr_ids),
        "net_delta": net_delta,
        "added_count": len(added_listings),
        "removed_count": len(removed_listings),
        "added_listings": added_listings,
        "removed_listings": removed_listings,
        "prev_total_advisors": prev_snapshot.get("total_advisors", 0),
        "curr_total_advisors": curr_snapshot.get("total_advisors", 0),
        "advisor_deltas": advisor_deltas,
        "summary_text": summary,
    }


def render_diff_markdown(diff: Dict[str, Any]) -> str:
    """Bildirim ve GitHub Actions Summary için okunaklı Türkçe Markdown raporu üretir."""
    lines = [
        f"# Coldwell Banker VIP — Günlük Portföy Takip Raporu",
        f"**Tarih:** {diff.get('compared_at')}  ",
        f"**Özet:** {diff.get('summary_text')}",
        "",
        "| Metrik | Önceki | Güncel | Değişim |",
        "| :--- | :---: | :---: | :---: |",
        f"| **Toplam Aktif Portföy** | {diff['prev_total_listings']} | **{diff['curr_total_listings']}** | `{diff['net_delta']:+d}` |",
        f"| **Aktif Danışman** | {diff['prev_total_advisors']} | **{diff['curr_total_advisors']}** | `{diff['curr_total_advisors'] - diff['prev_total_advisors']:+d}` |",
        f"| **Yeni Eklenen İlan** | - | **{diff['added_count']}** | `+{diff['added_count']}` |",
        f"| **Kalkan / Satılan İlan** | - | **{diff['removed_count']}** | `-{diff['removed_count']}` |",
        "",
    ]
    if diff["added_listings"]:
        lines.append("## 🟢 Yeni Eklenen Portföyler")
        for item in diff["added_listings"]:
            ph = f" ({item['advisor_phone']})" if item.get("advisor_phone") else ""
            lines.append(f"- **İlan #{item['id']}** — {item['advisor_name']}{ph} → {item['url']}")
        lines.append("")
    if diff["removed_listings"]:
        lines.append("## 🔴 Yayından Kalkan / Satılan Portföyler")
        for item in diff["removed_listings"]:
            ph = f" ({item['advisor_phone']})" if item.get("advisor_phone") else ""
            lines.append(f"- **İlan #{item['id']}** — {item['advisor_name']}{ph} → {item['url']}")
        lines.append("")
    if diff["advisor_deltas"]:
        lines.append("## 👤 Danışman Bazlı Değişimler")
        lines.append("| Danışman | Telefon | Önceki | Güncel | Fark |")
        lines.append("| :--- | :--- | :---: | :---: | :---: |")
        for ad in diff["advisor_deltas"]:
            lines.append(f"| {ad['name']} | {ad.get('phone') or '-'} | {ad['prev_count']} | {ad['curr_count']} | `{ad['delta']:+d}` |")
        lines.append("")
    return "\n".join(lines)


def dispatch_notifications(diff: Dict[str, Any], md_text: str, always_notify: bool = False) -> Dict[str, str]:
    """Değişiklik varsa (veya always_notify=True) yapılandırılmış kanallara bildirim gönderir."""
    results: Dict[str, str] = {}
    if not diff.get("has_changes") and not always_notify:
        return {"status": "skipped_no_changes"}

    _load_env_file()

    # 1) Telegram Bot (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID)
    tg_token = (os.environ.get("TELEGRAM_BOT_TOKEN") or "").strip()
    tg_chat = (os.environ.get("TELEGRAM_CHAT_ID") or "").strip()
    if tg_token and tg_chat:
        try:
            tg_msg = md_text[:3900]
            payload = urllib.parse.urlencode({"chat_id": tg_chat, "text": tg_msg}).encode("utf-8")
            req = urllib.request.Request(f"https://api.telegram.org/bot{tg_token}/sendMessage", data=payload, method="POST")
            with urllib.request.urlopen(req, timeout=15) as r:
                results["telegram"] = f"sent_http_{r.status}"
        except Exception as e:
            results["telegram"] = f"error:{str(e)[:120]}"

    # 2) E-posta (mailer.py varsa + VIP_ALERT_EMAIL)
    alert_email = (os.environ.get("VIP_ALERT_EMAIL") or os.environ.get("ALERT_EMAIL") or "").strip()
    if alert_email:
        try:
            import mailer  # type: ignore
            if hasattr(mailer, "send_email"):
                mailer.send_email(alert_email, diff.get("summary_text", "CB VIP Portföy Bildirimi"), md_text)
                results["email"] = "sent"
            else:
                results["email"] = "mailer_no_send_email"
        except Exception as e:
            results["email"] = f"error:{str(e)[:120]}"

    # 3) WhatsApp Cloud (wa_cloud.py varsa + VIP_ALERT_WHATSAPP)
    wa_to = (os.environ.get("VIP_ALERT_WHATSAPP") or "").strip()
    if wa_to:
        try:
            import wa_cloud  # type: ignore
            if hasattr(wa_cloud, "send_text_message"):
                wa_cloud.send_text_message(wa_to, diff.get("summary_text", "") + "\n\n" + md_text[:900])
                results["whatsapp"] = "sent"
        except Exception as e:
            results["whatsapp"] = f"error:{str(e)[:120]}"

    # 4) GitHub Actions Step Summary
    gh_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if gh_summary:
        try:
            with open(gh_summary, "a", encoding="utf-8") as f:
                f.write("\n" + md_text + "\n")
            results["github_summary"] = "written"
        except Exception as e:
            results["github_summary"] = f"error:{str(e)[:120]}"

    if not results:
        results["local_report"] = "saved_to_data_vip_daily_tracker"
    return results


def run_daily_vip_track(
    office_url: str = DEFAULT_OFFICE_URL,
    max_workers: int = 3,
    max_pages: int = 8,
    always_notify: bool = False,
) -> Dict[str, Any]:
    """Tam günlük CB VIP tarama -> diff -> kayıt -> bildirim boru hattını çalıştırır."""
    TRACKER_DIR.mkdir(parents=True, exist_ok=True)
    HISTORY_DIR.mkdir(parents=True, exist_ok=True)

    prev_snapshot = None
    if LATEST_SNAPSHOT_FILE.exists():
        try:
            prev_snapshot = json.loads(LATEST_SNAPSHOT_FILE.read_text(encoding="utf-8"))
        except Exception:
            prev_snapshot = None

    curr_snapshot = scan_office_snapshot(office_url=office_url, max_workers=max_workers, max_pages=max_pages)
    diff = compute_portfolio_diff(prev_snapshot, curr_snapshot)
    md_text = render_diff_markdown(diff)
    notify_res = dispatch_notifications(diff, md_text, always_notify=always_notify)
    diff["notifications"] = notify_res

    # Kalıcı kayıt (önce snapshot kaydedilir ki buyer matcher güncel CB VIP ilanlarını okusun)
    LATEST_SNAPSHOT_FILE.write_text(json.dumps(curr_snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
    day_file = HISTORY_DIR / f"{curr_snapshot['date']}.json"
    day_file.write_text(json.dumps(curr_snapshot, ensure_ascii=False, indent=2), encoding="utf-8")

    # Post-scan hook: Aktif alıcı taleplerini yeni CB VIP portföy havuzu ile eşleştir & Telegram bildirimi gönder
    buyer_match_sweep: Dict[str, Any] = {"ok": False, "skipped": True}
    try:
        import nexa_buyer_matcher as _buyer_matcher
        sweep_res = _buyer_matcher.run_cb_vip_match_sweep(notify_telegram=True)
        buyer_match_sweep = {
            "ok": bool(sweep_res.get("ok", True)),
            "min_score": sweep_res.get("min_score"),
            "buyers_checked": sweep_res.get("buyers_checked", 0),
            "listings_checked": sweep_res.get("listings_checked", 0),
            "new_matches_count": sweep_res.get("new_matches_count", 0),
            "alerts_sent": sweep_res.get("alerts_sent", 0),
            "details": sweep_res.get("details", []),
        }
    except Exception as _sweep_err:
        buyer_match_sweep = {
            "ok": False,
            "error": str(_sweep_err)[:240],
        }
        print(f"[WARN] Buyer match sweep hook failed: {_sweep_err}", flush=True)

    diff["buyer_match_sweep"] = buyer_match_sweep
    LATEST_DIFF_JSON.write_text(json.dumps(diff, ensure_ascii=False, indent=2), encoding="utf-8")
    LATEST_DIFF_MD.write_text(md_text, encoding="utf-8")

    return {"snapshot": curr_snapshot, "diff": diff, "markdown": md_text, "buyer_match_sweep": buyer_match_sweep}


def get_latest_tracker_status() -> Dict[str, Any]:
    """Flask API için son snapshot, son diff raporu ve son 7 günlük tarihçe özetini döndürür."""
    snap = json.loads(LATEST_SNAPSHOT_FILE.read_text(encoding="utf-8")) if LATEST_SNAPSHOT_FILE.exists() else None
    diff = json.loads(LATEST_DIFF_JSON.read_text(encoding="utf-8")) if LATEST_DIFF_JSON.exists() else None
    history_points = []
    if HISTORY_DIR.exists():
        for fp in sorted(HISTORY_DIR.glob("*.json"))[-14:]:
            try:
                d = json.loads(fp.read_text(encoding="utf-8"))
                history_points.append({
                    "date": d.get("date") or fp.stem,
                    "total_advisors": d.get("total_advisors", 0),
                    "total_listings": d.get("total_listings", 0),
                    "captured_at": d.get("captured_at"),
                })
            except Exception:
                continue
    return {
        "ok": True,
        "has_snapshot": snap is not None,
        "office_url": (snap or {}).get("ekibimiz_url") or DEFAULT_OFFICE_URL,
        "captured_at": (snap or {}).get("captured_at"),
        "total_advisors": (snap or {}).get("total_advisors", 0),
        "total_listings": (snap or {}).get("total_listings", 0),
        "diff": diff,
        "history": history_points,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="NEXA CB VIP Günlük Portföy Takip & Bildirim Motoru")
    parser.add_argument("--url", default=DEFAULT_OFFICE_URL, help="Hedef /ekibimiz URL'si")
    parser.add_argument("--workers", type=int, default=3, help="Paralel danışman worker sayısı (1-4)")
    parser.add_argument("--max-pages", type=int, default=8, help="Danışman başına maks sayfa")
    parser.add_argument("--always-notify", action="store_true", help="Değişiklik olmasa da bildirim gönder")
    args = parser.parse_args()

    out = run_daily_vip_track(
        office_url=args.url,
        max_workers=args.workers,
        max_pages=args.max_pages,
        always_notify=args.always_notify,
    )
    print(out["diff"]["summary_text"])
    print(f"Elapsed: {out['snapshot']['elapsed_seconds']}s | Notifications: {out['diff']['notifications']}")
