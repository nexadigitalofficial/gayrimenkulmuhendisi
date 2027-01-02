"""NEXA RADAR — Bölge Uzmanı (Regional Market Intelligence & Delta Alert Engine).

Tracks user-selected real estate zones (Ankara prestige neighborhoods or any custom
Sahibinden search URL), fetches active listings via our compliant Google PageSpeed
Insights 4-category extraction pipeline (with hybrid snapshot ingest fallback),
stores daily time-series snapshots in SQLite (`nexa_crm.db`), detects 4-way changes:
  1. New listings (`new`)
  2. Removed / sold listings (`removed`)
  3. Price drops (`price_drop`)
  4. Price increases (`price_rise`)
and dispatches rich executive Telegram briefings only when changes occur.
"""
from __future__ import annotations

import argparse
import html as _html
import json
import os
import re
import sqlite3
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "nexa_crm.db"

# Ankara Prestige Zone Presets (1-click activation from CRM)
ANKARA_PRESET_ZONES: List[Dict[str, Any]] = [
    {
        "key": "cankaya-bahcelievler",
        "name": "Çankaya · Bahçelievler (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Bahçelievler",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-bahcelievler?pagingSize=50",
    },
    {
        "key": "cankaya-beytepe",
        "name": "Çankaya · Beytepe (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Beytepe",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-beytepe?pagingSize=50",
    },
    {
        "key": "cankaya-incek",
        "name": "Çankaya · İncek (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "İncek",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-incek?pagingSize=50",
    },
    {
        "key": "cankaya-oran",
        "name": "Çankaya · Oran (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Oran",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-oran?pagingSize=50",
    },
    {
        "key": "cankaya-yasamkent",
        "name": "Çankaya · Yaşamkent (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Yaşamkent",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-yasamkent?pagingSize=50",
    },
    {
        "key": "cankaya-umitkoy",
        "name": "Çankaya · Ümitköy (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Ümitköy",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-umitkoy?pagingSize=50",
    },
    {
        "key": "cankaya-cayyolu",
        "name": "Çankaya · Çayyolu (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Çayyolu",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-cayyolu?pagingSize=50",
    },
    {
        "key": "cankaya-gop",
        "name": "Çankaya · Gaziosmanpaşa (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Gaziosmanpaşa",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-gaziosmanpasa?pagingSize=50",
    },
    {
        "key": "cankaya-kavaklidere",
        "name": "Çankaya · Kavaklıdere (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Kavaklıdere",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-kavaklidere?pagingSize=50",
    },
    {
        "key": "cankaya-bilkent",
        "name": "Çankaya · Bilkent (Satılık Daire)",
        "city": "Ankara",
        "district": "Çankaya",
        "neighborhood": "Bilkent",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-cankaya-bilkent?pagingSize=50",
    },
    {
        "key": "golbasi-incek-villa",
        "name": "Gölbaşı · İncek (Satılık Villa)",
        "city": "Ankara",
        "district": "Gölbaşı",
        "neighborhood": "İncek",
        "category": "satilik-villa",
        "search_url": "https://www.sahibinden.com/satilik-villa/ankara-golbasi-incek?pagingSize=50",
    },
    {
        "key": "yenimahalle-cakirlar",
        "name": "Yenimahalle · Çakırlar (Satılık Daire)",
        "city": "Ankara",
        "district": "Yenimahalle",
        "neighborhood": "Çakırlar",
        "category": "satilik-daire",
        "search_url": "https://www.sahibinden.com/satilik-daire/ankara-yenimahalle-cakirlar?pagingSize=50",
    },
]


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _tr_slug(text: str) -> str:
    tbl = str.maketrans("çğıöşüÇĞİÖŞÜ ", "cgiosucgiosu-")
    s = (text or "").strip().translate(tbl).lower()
    s = re.sub(r"[^a-z0-9\-]+", "", s)
    return re.sub(r"-{2,}", "-", s).strip("-")


def build_sahibinden_zone_url(
    city: str = "Ankara",
    district: str = "Çankaya",
    neighborhood: str = "",
    category: str = "satilik-daire",
    min_price: int = 0,
    max_price: int = 0,
    min_sqm: int = 0,
    max_sqm: int = 0,
) -> str:
    parts = [_tr_slug(city), _tr_slug(district)]
    if neighborhood:
        parts.append(_tr_slug(neighborhood))
    slug = "-".join([p for p in parts if p])
    cat = _tr_slug(category) or "satilik-daire"
    qs: Dict[str, Any] = {"pagingSize": 50}
    if min_price > 0:
        qs["price_min"] = int(min_price)
    if max_price > 0:
        qs["price_max"] = int(max_price)
    if min_sqm > 0:
        qs["a24_min"] = int(min_sqm)
    if max_sqm > 0:
        qs["a24_max"] = int(max_sqm)
    return f"https://www.sahibinden.com/{cat}/{slug}?{urllib.parse.urlencode(qs)}"


def _get_conn(db_path: Optional[Path] = None) -> sqlite3.Connection:
    path = Path(db_path) if db_path else DEFAULT_DB_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=20.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_radar_db(db_path: Optional[Path] = None) -> Path:
    path = Path(db_path) if db_path else DEFAULT_DB_PATH
    conn = _get_conn(path)
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS radar_zones (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                city TEXT DEFAULT 'Ankara',
                district TEXT DEFAULT '',
                neighborhood TEXT DEFAULT '',
                category TEXT DEFAULT 'satilik-daire',
                search_url TEXT NOT NULL,
                min_price INTEGER DEFAULT 0,
                max_price INTEGER DEFAULT 0,
                min_sqm INTEGER DEFAULT 0,
                max_sqm INTEGER DEFAULT 0,
                is_active INTEGER DEFAULT 1,
                notify_telegram INTEGER DEFAULT 1,
                notify_on_no_change INTEGER DEFAULT 0,
                scan_count INTEGER DEFAULT 0,
                last_scan_at TEXT,
                last_listing_count INTEGER DEFAULT 0,
                last_avg_price INTEGER DEFAULT 0,
                last_avg_sqm_price INTEGER DEFAULT 0,
                last_status TEXT DEFAULT 'Henüz taranmadı',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS radar_listings (
                zone_id TEXT NOT NULL,
                listing_id TEXT NOT NULL,
                title TEXT NOT NULL,
                price_tl INTEGER DEFAULT 0,
                prev_price_tl INTEGER DEFAULT 0,
                sqm INTEGER DEFAULT 0,
                rooms TEXT DEFAULT '',
                url TEXT DEFAULT '',
                first_seen_at TEXT NOT NULL,
                last_seen_at TEXT NOT NULL,
                is_active INTEGER DEFAULT 1,
                PRIMARY KEY (zone_id, listing_id),
                FOREIGN KEY (zone_id) REFERENCES radar_zones(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS radar_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                zone_id TEXT NOT NULL,
                scan_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                listing_id TEXT NOT NULL,
                title TEXT NOT NULL,
                url TEXT DEFAULT '',
                old_price_tl INTEGER DEFAULT 0,
                new_price_tl INTEGER DEFAULT 0,
                price_diff_tl INTEGER DEFAULT 0,
                price_diff_pct REAL DEFAULT 0.0,
                sqm INTEGER DEFAULT 0,
                rooms TEXT DEFAULT '',
                notified_telegram INTEGER DEFAULT 0,
                detected_at TEXT NOT NULL,
                FOREIGN KEY (zone_id) REFERENCES radar_zones(id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_radar_events_zone_time
                ON radar_events(zone_id, detected_at DESC);
            CREATE INDEX IF NOT EXISTS idx_radar_events_type
                ON radar_events(event_type, detected_at DESC);
            CREATE INDEX IF NOT EXISTS idx_radar_listings_active
                ON radar_listings(zone_id, is_active);
            """
        )
        conn.commit()
    finally:
        conn.close()
    return path


def _parse_int(val: Any) -> int:
    if val is None or val == "":
        return 0
    if isinstance(val, (int, float)):
        return max(0, int(val))
    digits = re.sub(r"[^\d]", "", str(val))
    return int(digits) if digits else 0


def _fmt_tl(amount: int) -> str:
    if not amount or amount <= 0:
        return "Fiyat Yok"
    return f"{int(amount):,}".replace(",", ".") + " TL"


def _normalize_listing(raw: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    url = str(raw.get("url") or raw.get("link") or "").strip()
    lid = str(raw.get("listing_id") or raw.get("id") or "").strip()
    if not lid and url:
        m = re.search(r"-(\d{7,12})/detay", url)
        if m:
            lid = m.group(1)
    if not lid:
        return None
    if url and not url.startswith("http"):
        url = "https://www.sahibinden.com" + (url if url.startswith("/") else "/" + url)
    if not url:
        url = f"https://www.sahibinden.com/ilan/{lid}/detay"
    title = str(raw.get("title") or raw.get("name") or f"İlan #{lid}").strip()
    price_tl = _parse_int(raw.get("price_tl") or raw.get("price"))
    sqm = _parse_int(raw.get("sqm") or raw.get("m2") or raw.get("area"))
    rooms = str(raw.get("rooms") or raw.get("oda") or "").strip()
    if not rooms:
        rm = re.search(r"\b(\d\+\d|stüdyo|villa)\b", title, re.I)
        if rm:
            rooms = rm.group(1)
    return {
        "listing_id": lid,
        "title": title[:220],
        "price_tl": price_tl,
        "sqm": sqm,
        "rooms": rooms[:24],
        "url": url,
    }


# ---------------------------------------------------------------------------
# Zone CRUD
# ---------------------------------------------------------------------------

def create_zone(payload: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    init_radar_db(db_path)
    preset_key = str(payload.get("preset_key") or "").strip()
    preset = next((p for p in ANKARA_PRESET_ZONES if p["key"] == preset_key), None)

    city = str(payload.get("city") or (preset["city"] if preset else "Ankara")).strip()
    district = str(payload.get("district") or (preset["district"] if preset else "")).strip()
    neighborhood = str(payload.get("neighborhood") or (preset["neighborhood"] if preset else "")).strip()
    category = str(payload.get("category") or (preset["category"] if preset else "satilik-daire")).strip()
    min_price = _parse_int(payload.get("min_price"))
    max_price = _parse_int(payload.get("max_price"))
    min_sqm = _parse_int(payload.get("min_sqm"))
    max_sqm = _parse_int(payload.get("max_sqm"))

    search_url = str(payload.get("search_url") or "").strip()
    if not search_url:
        if preset and not (min_price or max_price or min_sqm or max_sqm):
            search_url = preset["search_url"]
        else:
            search_url = build_sahibinden_zone_url(
                city=city,
                district=district,
                neighborhood=neighborhood,
                category=category,
                min_price=min_price,
                max_price=max_price,
                min_sqm=min_sqm,
                max_sqm=max_sqm,
            )

    name = str(payload.get("name") or "").strip()
    if not name:
        if preset:
            name = preset["name"]
        else:
            loc = " · ".join([x for x in [district, neighborhood] if x]) or city
            name = f"{loc} ({category})"

    now = _utc_now()
    zone_id = "zn_" + uuid.uuid4().hex[:10]
    is_active = 1 if payload.get("is_active", True) else 0
    notify_telegram = 1 if payload.get("notify_telegram", True) else 0
    notify_on_no_change = 1 if payload.get("notify_on_no_change", False) else 0

    conn = _get_conn(db_path)
    try:
        conn.execute(
            """
            INSERT INTO radar_zones (
                id, name, city, district, neighborhood, category, search_url,
                min_price, max_price, min_sqm, max_sqm,
                is_active, notify_telegram, notify_on_no_change,
                created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                zone_id, name, city, district, neighborhood, category, search_url,
                min_price, max_price, min_sqm, max_sqm,
                is_active, notify_telegram, notify_on_no_change,
                now, now,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return {"ok": True, "zone": get_zone(zone_id, db_path=db_path)}


def get_zone(zone_id: str, db_path: Optional[Path] = None) -> Optional[Dict[str, Any]]:
    init_radar_db(db_path)
    conn = _get_conn(db_path)
    try:
        row = conn.execute("SELECT * FROM radar_zones WHERE id = ?", (zone_id,)).fetchone()
        if not row:
            return None
        z = dict(row)
        counts = conn.execute(
            """
            SELECT event_type, COUNT(*) AS cnt
            FROM radar_events
            WHERE zone_id = ?
            GROUP BY event_type
            """,
            (zone_id,),
        ).fetchall()
        ev_map = {r["event_type"]: r["cnt"] for r in counts}
        z["event_counts"] = {
            "new": ev_map.get("new", 0),
            "removed": ev_map.get("removed", 0),
            "price_drop": ev_map.get("price_drop", 0),
            "price_rise": ev_map.get("price_rise", 0),
        }
        return z
    finally:
        conn.close()


def list_zones(db_path: Optional[Path] = None) -> List[Dict[str, Any]]:
    init_radar_db(db_path)
    conn = _get_conn(db_path)
    try:
        rows = conn.execute(
            "SELECT id FROM radar_zones ORDER BY is_active DESC, created_at DESC"
        ).fetchall()
    finally:
        conn.close()
    return [z for r in rows if (z := get_zone(r["id"], db_path=db_path))]


def update_zone(zone_id: str, patch: Dict[str, Any], db_path: Optional[Path] = None) -> Dict[str, Any]:
    init_radar_db(db_path)
    allowed = {
        "name", "city", "district", "neighborhood", "category", "search_url",
        "min_price", "max_price", "min_sqm", "max_sqm",
        "is_active", "notify_telegram", "notify_on_no_change",
    }
    sets = []
    vals: List[Any] = []
    for k, v in (patch or {}).items():
        if k not in allowed:
            continue
        if k in ("is_active", "notify_telegram", "notify_on_no_change"):
            v = 1 if v else 0
        elif k in ("min_price", "max_price", "min_sqm", "max_sqm"):
            v = _parse_int(v)
        sets.append(f"{k} = ?")
        vals.append(v)
    if not sets:
        return {"ok": True, "zone": get_zone(zone_id, db_path=db_path)}
    sets.append("updated_at = ?")
    vals.append(_utc_now())
    vals.append(zone_id)
    conn = _get_conn(db_path)
    try:
        conn.execute(f"UPDATE radar_zones SET {', '.join(sets)} WHERE id = ?", vals)
        conn.commit()
    finally:
        conn.close()
    return {"ok": True, "zone": get_zone(zone_id, db_path=db_path)}


def delete_zone(zone_id: str, db_path: Optional[Path] = None) -> Dict[str, Any]:
    init_radar_db(db_path)
    conn = _get_conn(db_path)
    try:
        cur = conn.execute("DELETE FROM radar_zones WHERE id = ?", (zone_id,))
        conn.commit()
        return {"ok": cur.rowcount > 0, "deleted_id": zone_id}
    finally:
        conn.close()


def list_events(
    zone_id: Optional[str] = None,
    event_type: Optional[str] = None,
    limit: int = 100,
    db_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    init_radar_db(db_path)
    where = []
    vals: List[Any] = []
    if zone_id:
        where.append("e.zone_id = ?")
        vals.append(zone_id)
    if event_type and event_type != "all":
        where.append("e.event_type = ?")
        vals.append(event_type)
    clause = ("WHERE " + " AND ".join(where)) if where else ""
    vals.append(max(1, min(int(limit), 500)))
    conn = _get_conn(db_path)
    try:
        rows = conn.execute(
            f"""
            SELECT e.*, z.name AS zone_name, z.district, z.neighborhood
            FROM radar_events e
            JOIN radar_zones z ON z.id = e.zone_id
            {clause}
            ORDER BY e.detected_at DESC, e.id DESC
            LIMIT ?
            """,
            vals,
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


# ---------------------------------------------------------------------------
# PageSpeed 4-Category Zone Listing Extractor (Our Compliant Engine)
# ---------------------------------------------------------------------------

def _load_pagespeed_api_key() -> str:
    key = os.environ.get("PAGESPEED_API_KEY", "").strip()
    if key:
        return key
    env_file = BASE_DIR / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.strip().startswith("PAGESPEED_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def _extract_listings_from_pagespeed_json(psi_json: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Extracts Sahibinden listing IDs, titles, prices, m², rooms from PageSpeed Lighthouse JSON."""
    raw_blob = json.dumps(psi_json, ensure_ascii=False)
    found: Dict[str, Dict[str, Any]] = {}

    # 1. Extract all listing URLs from anchors / DOM snippets / network requests
    url_pattern = re.compile(
        r"https?://(?:www\.)?sahibinden\.com/ilan/([a-z0-9\-]+-(\d{8,12}))/detay",
        re.IGNORECASE,
    )
    for m in url_pattern.finditer(raw_blob):
        slug, lid = m.group(1), m.group(2)
        if lid not in found:
            readable_title = slug.rsplit("-", 1)[0].replace("-", " ").title()
            found[lid] = {
                "listing_id": lid,
                "title": readable_title,
                "price_tl": 0,
                "sqm": 0,
                "rooms": "",
                "url": f"https://www.sahibinden.com/ilan/{slug}/detay",
            }

    # 2. Enrich from structured Lighthouse audit items (snippets with price / title / m2)
    audits = (psi_json.get("lighthouseResult") or {}).get("audits") or {}
    for audit_val in audits.values():
        details = audit_val.get("details") if isinstance(audit_val, dict) else None
        items = details.get("items") if isinstance(details, dict) else None
        if not isinstance(items, list):
            continue
        for item in items:
            item_str = json.dumps(item, ensure_ascii=False)
            id_match = re.search(r"-(\d{8,12})/detay", item_str)
            if not id_match:
                continue
            lid = id_match.group(1)
            entry = found.get(lid)
            if not entry:
                continue
            # Try to extract TL price from snippet
            pm = re.search(r"(\d{1,3}(?:\.\d{3}){1,3})\s*TL", item_str)
            if pm and not entry["price_tl"]:
                entry["price_tl"] = _parse_int(pm.group(1))
            # Try to extract m2
            sm = re.search(r"\b(\d{2,4})\s*m²", item_str, re.I)
            if sm and not entry["sqm"]:
                entry["sqm"] = int(sm.group(1))
            # Try to extract room count
            rm = re.search(r"\b(\d\+\d)\b", item_str)
            if rm and not entry["rooms"]:
                entry["rooms"] = rm.group(1)

    return list(found.values())


def fetch_zone_listings_pagespeed(search_url: str, max_pages: int = 2) -> Tuple[List[Dict[str, Any]], str]:
    """Fetches zone listings via Google PageSpeed Insights 4-Category API."""
    api_key = _load_pagespeed_api_key()
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    all_listings: Dict[str, Dict[str, Any]] = {}
    notes: List[str] = []

    for page_idx in range(max(1, min(max_pages, 4))):
        target_url = search_url
        if page_idx > 0:
            sep = "&" if "?" in target_url else "?"
            target_url = f"{target_url}{sep}pagingOffset={page_idx * 50}"

        params = [
            ("url", target_url),
            ("strategy", "desktop"),
            ("category", "performance"),
            ("category", "seo"),
            ("category", "accessibility"),
            ("category", "best-practices"),
        ]
        if api_key:
            params.append(("key", api_key))
        psi_url = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?" + urllib.parse.urlencode(params)

        try:
            req = urllib.request.Request(psi_url, headers={"User-Agent": "NEXA-Radar/1.0"})
            with opener.open(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8", errors="ignore"))
            extracted = _extract_listings_from_pagespeed_json(data)
            for item in extracted:
                all_listings[item["listing_id"]] = item
            notes.append(f"Sayfa {page_idx + 1}: {len(extracted)} ilan")
            if len(extracted) < 15:
                break
        except Exception as exc:
            notes.append(f"Sayfa {page_idx + 1} PSI uyarısı: {str(exc)[:110]}")
            break

    return list(all_listings.values()), " | ".join(notes)


# ---------------------------------------------------------------------------
# 4-Way Delta Engine & Telegram Executive Briefing
# ---------------------------------------------------------------------------

def format_radar_telegram_html(zone: Dict[str, Any], events: List[Dict[str, Any]], stats: Dict[str, Any]) -> str:
    zname = _html.escape(str(zone.get("name") or "Bölge"))
    drops = [e for e in events if e["event_type"] == "price_drop"]
    news = [e for e in events if e["event_type"] == "new"]
    rises = [e for e in events if e["event_type"] == "price_rise"]
    removed = [e for e in events if e["event_type"] == "removed"]

    lines = [
        f"📡 <b>NEXA RADAR · BÖLGE UZMANI RAPORU</b>",
        f"📍 <b>{zname}</b>",
        f"📊 Aktif: <b>{stats.get('active_count', 0)}</b> ilan"
        + (f" · Ort: <b>{_fmt_tl(stats.get('avg_price', 0))}</b>" if stats.get("avg_price") else "")
        + (f" · <b>{_fmt_tl(stats.get('avg_sqm_price', 0))}/m²</b>" if stats.get("avg_sqm_price") else ""),
        f"🔄 Değişim: 📉 {len(drops)} düşüş · 🆕 {len(news)} yeni · 📈 {len(rises)} artış · ❌ {len(removed)} kalkan",
        "",
    ]

    if drops:
        lines.append("📉 <b>FİYATI DÜŞEN FIRSATLAR:</b>")
        for e in drops[:6]:
            t = _html.escape(e["title"][:68])
            pct = f"{e['price_diff_pct']:.1f}%"
            lines.append(
                f"• <a href=\"{_html.escape(e['url'])}\">{t}</a>\n"
                f"   <s>{_fmt_tl(e['old_price_tl'])}</s> → <b>{_fmt_tl(e['new_price_tl'])}</b> ({pct})"
            )
        lines.append("")

    if news:
        lines.append("🆕 <b>YENİ GİREN İLANLAR:</b>")
        for e in news[:6]:
            t = _html.escape(e["title"][:68])
            p_txt = _fmt_tl(e["new_price_tl"]) if e.get("new_price_tl") else "Detayda"
            lines.append(f"• <a href=\"{_html.escape(e['url'])}\">{t}</a> — <b>{p_txt}</b>")
        lines.append("")

    if rises:
        lines.append("📈 <b>FİYATI ARTAN İLANLAR:</b>")
        for e in rises[:4]:
            t = _html.escape(e["title"][:68])
            pct = f"+{e['price_diff_pct']:.1f}%"
            lines.append(
                f"• <a href=\"{_html.escape(e['url'])}\">{t}</a>\n"
                f"   {_fmt_tl(e['old_price_tl'])} → <b>{_fmt_tl(e['new_price_tl'])}</b> ({pct})"
            )
        lines.append("")

    if removed:
        lines.append("❌ <b>YAYINDAN KALKAN / SATILAN İLANLAR:</b>")
        for e in removed[:5]:
            t = _html.escape(e["title"][:68])
            lines.append(f"• {t} (Son: {_fmt_tl(e['old_price_tl'])})")
        lines.append("")

    lines.append(f"⏰ {datetime.now().strftime('%d.%m.%Y %H:%M')} · NEXA CRM Bölge Uzmanı")
    return "\n".join(lines).strip()


def _send_telegram(html_text: str, db_path: Optional[Path] = None) -> Dict[str, Any]:
    try:
        import nexa_buyer_matcher as nbm
        return nbm.send_telegram_message(html_text, db_path=db_path)
    except Exception as exc:
        return {"ok": False, "detail": str(exc)}


def ingest_zone_listings(
    zone_id: str,
    raw_listings: List[Dict[str, Any]],
    notify_telegram: bool = True,
    source_note: str = "manual_ingest",
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    """Processes a fresh listing snapshot for a zone, computes 4-way delta, persists & alerts."""
    init_radar_db(db_path)
    zone = get_zone(zone_id, db_path=db_path)
    if not zone:
        return {"ok": False, "error": "Bölge bulunamadı"}

    normalized: Dict[str, Dict[str, Any]] = {}
    for raw in raw_listings or []:
        n = _normalize_listing(raw)
        if n:
            normalized[n["listing_id"]] = n

    now = _utc_now()
    scan_id = "scn_" + uuid.uuid4().hex[:10]

    # Safety guard: if an upstream fetch returned 0 listings while we already had active listings,
    # record status without wiping active listings or firing false 'removed' alerts!
    if not normalized and (zone.get("scan_count") or 0) > 0:
        conn = _get_conn(db_path)
        try:
            conn.execute(
                "UPDATE radar_zones SET last_scan_at = ?, last_status = ?, updated_at = ? WHERE id = ?",
                (now, f"Uyarı: 0 ilan döndü (koruma aktif) · {source_note}", now, zone_id),
            )
            conn.commit()
        finally:
            conn.close()
        return {
            "ok": True,
            "zone_id": zone_id,
            "baseline": False,
            "active_count": zone.get("last_listing_count", 0),
            "events": [],
            "telegram": {"ok": False, "detail": "0 ilan döndü, değişiklik işlenmedi"},
            "note": source_note,
        }

    is_baseline = (zone.get("scan_count") or 0) == 0
    events: List[Dict[str, Any]] = []

    conn = _get_conn(db_path)
    try:
        prev_rows = conn.execute(
            "SELECT * FROM radar_listings WHERE zone_id = ? AND is_active = 1",
            (zone_id,),
        ).fetchall()
        prev_map = {r["listing_id"]: dict(r) for r in prev_rows}

        for lid, item in normalized.items():
            old = prev_map.get(lid)
            if not old:
                conn.execute(
                    """
                    INSERT INTO radar_listings (
                        zone_id, listing_id, title, price_tl, prev_price_tl,
                        sqm, rooms, url, first_seen_at, last_seen_at, is_active
                    ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 1)
                    ON CONFLICT(zone_id, listing_id) DO UPDATE SET
                        title = excluded.title,
                        prev_price_tl = radar_listings.price_tl,
                        price_tl = excluded.price_tl,
                        sqm = CASE WHEN excluded.sqm > 0 THEN excluded.sqm ELSE radar_listings.sqm END,
                        rooms = CASE WHEN excluded.rooms != '' THEN excluded.rooms ELSE radar_listings.rooms END,
                        url = excluded.url,
                        last_seen_at = excluded.last_seen_at,
                        is_active = 1
                    """,
                    (
                        zone_id, lid, item["title"], item["price_tl"],
                        item["sqm"], item["rooms"], item["url"], now, now,
                    ),
                )
                if not is_baseline:
                    events.append({
                        "event_type": "new",
                        "listing_id": lid,
                        "title": item["title"],
                        "url": item["url"],
                        "old_price_tl": 0,
                        "new_price_tl": item["price_tl"],
                        "price_diff_tl": 0,
                        "price_diff_pct": 0.0,
                        "sqm": item["sqm"],
                        "rooms": item["rooms"],
                    })
            else:
                old_p = int(old.get("price_tl") or 0)
                new_p = int(item["price_tl"] or 0)
                eff_p = new_p if new_p > 0 else old_p
                prev_p = old_p if (new_p > 0 and old_p > 0 and new_p != old_p) else int(old.get("prev_price_tl") or 0)
                conn.execute(
                    """
                    UPDATE radar_listings
                    SET title = ?, price_tl = ?, prev_price_tl = ?,
                        sqm = CASE WHEN ? > 0 THEN ? ELSE sqm END,
                        rooms = CASE WHEN ? != '' THEN ? ELSE rooms END,
                        url = ?, last_seen_at = ?, is_active = 1
                    WHERE zone_id = ? AND listing_id = ?
                    """,
                    (
                        item["title"], eff_p, prev_p,
                        item["sqm"], item["sqm"],
                        item["rooms"], item["rooms"],
                        item["url"], now, zone_id, lid,
                    ),
                )
                if not is_baseline and old_p > 0 and new_p > 0 and new_p != old_p:
                    diff = new_p - old_p
                    pct = round((diff / old_p) * 100.0, 2)
                    ev_type = "price_drop" if diff < 0 else "price_rise"
                    events.append({
                        "event_type": ev_type,
                        "listing_id": lid,
                        "title": item["title"],
                        "url": item["url"],
                        "old_price_tl": old_p,
                        "new_price_tl": new_p,
                        "price_diff_tl": diff,
                        "price_diff_pct": pct,
                        "sqm": item["sqm"] or int(old.get("sqm") or 0),
                        "rooms": item["rooms"] or str(old.get("rooms") or ""),
                    })

        # Removed listings
        if not is_baseline:
            for lid, old in prev_map.items():
                if lid not in normalized:
                    conn.execute(
                        "UPDATE radar_listings SET is_active = 0 WHERE zone_id = ? AND listing_id = ?",
                        (zone_id, lid),
                    )
                    events.append({
                        "event_type": "removed",
                        "listing_id": lid,
                        "title": old["title"],
                        "url": old["url"],
                        "old_price_tl": int(old.get("price_tl") or 0),
                        "new_price_tl": 0,
                        "price_diff_tl": 0,
                        "price_diff_pct": 0.0,
                        "sqm": int(old.get("sqm") or 0),
                        "rooms": str(old.get("rooms") or ""),
                    })

        # Compute zone market averages
        prices = [x["price_tl"] for x in normalized.values() if x["price_tl"] > 0]
        sqm_prices = [
            int(x["price_tl"] / x["sqm"])
            for x in normalized.values()
            if x["price_tl"] > 0 and x["sqm"] >= 20
        ]
        avg_price = int(sum(prices) / len(prices)) if prices else 0
        avg_sqm_price = int(sum(sqm_prices) / len(sqm_prices)) if sqm_prices else 0
        stats = {
            "active_count": len(normalized),
            "avg_price": avg_price,
            "avg_sqm_price": avg_sqm_price,
        }

        # Telegram notification (only when events exist or notify_on_no_change is enabled)
        tg_res: Dict[str, Any] = {"ok": False, "detail": "Değişiklik yok"}
        should_notify = (
            notify_telegram
            and bool(zone.get("notify_telegram"))
            and not is_baseline
            and (len(events) > 0 or bool(zone.get("notify_on_no_change")))
        )
        if should_notify:
            html_msg = format_radar_telegram_html(zone, events, stats)
            tg_res = _send_telegram(html_msg, db_path=db_path)

        notified_flag = 1 if tg_res.get("ok") else 0
        for ev in events:
            conn.execute(
                """
                INSERT INTO radar_events (
                    zone_id, scan_id, event_type, listing_id, title, url,
                    old_price_tl, new_price_tl, price_diff_tl, price_diff_pct,
                    sqm, rooms, notified_telegram, detected_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    zone_id, scan_id, ev["event_type"], ev["listing_id"], ev["title"], ev["url"],
                    ev["old_price_tl"], ev["new_price_tl"], ev["price_diff_tl"], ev["price_diff_pct"],
                    ev["sqm"], ev["rooms"], notified_flag, now,
                ),
            )

        status_msg = (
            f"Baz kayıt: {len(normalized)} ilan ({source_note})"
            if is_baseline
            else f"{len(normalized)} aktif · {len(events)} değişim ({source_note})"
        )
        conn.execute(
            """
            UPDATE radar_zones
            SET scan_count = scan_count + 1,
                last_scan_at = ?,
                last_listing_count = ?,
                last_avg_price = ?,
                last_avg_sqm_price = ?,
                last_status = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (now, len(normalized), avg_price, avg_sqm_price, status_msg, now, zone_id),
        )
        conn.commit()
    finally:
        conn.close()

    return {
        "ok": True,
        "zone_id": zone_id,
        "scan_id": scan_id,
        "baseline": is_baseline,
        "active_count": len(normalized),
        "avg_price": avg_price,
        "avg_sqm_price": avg_sqm_price,
        "events_count": len(events),
        "events": events,
        "telegram": tg_res,
        "note": source_note,
    }


def scan_zone(
    zone_id: str,
    max_pages: int = 2,
    notify_telegram: bool = True,
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    """Fetches live listings for a zone via PageSpeed 4-Cat API and runs 4-way delta."""
    zone = get_zone(zone_id, db_path=db_path)
    if not zone:
        return {"ok": False, "error": "Bölge bulunamadı"}
    listings, note = fetch_zone_listings_pagespeed(zone["search_url"], max_pages=max_pages)
    return ingest_zone_listings(
        zone_id=zone_id,
        raw_listings=listings,
        notify_telegram=notify_telegram,
        source_note=f"PageSpeed 4-Kat · {note}",
        db_path=db_path,
    )


def scan_all_active_zones(
    max_pages: int = 2,
    notify_telegram: bool = True,
    db_path: Optional[Path] = None,
) -> Dict[str, Any]:
    zones = [z for z in list_zones(db_path=db_path) if z.get("is_active")]
    results = []
    total_events = 0
    alerts_sent = 0
    for z in zones:
        res = scan_zone(z["id"], max_pages=max_pages, notify_telegram=notify_telegram, db_path=db_path)
        results.append(res)
        total_events += int(res.get("events_count") or 0)
        if (res.get("telegram") or {}).get("ok"):
            alerts_sent += 1
    return {
        "ok": True,
        "zones_scanned": len(zones),
        "total_events": total_events,
        "alerts_sent": alerts_sent,
        "results": results,
    }


def send_zone_summary_telegram(zone_id: str, db_path: Optional[Path] = None) -> Dict[str, Any]:
    zone = get_zone(zone_id, db_path=db_path)
    if not zone:
        return {"ok": False, "error": "Bölge bulunamadı"}
    recent = list_events(zone_id=zone_id, limit=15, db_path=db_path)
    stats = {
        "active_count": zone.get("last_listing_count", 0),
        "avg_price": zone.get("last_avg_price", 0),
        "avg_sqm_price": zone.get("last_avg_sqm_price", 0),
    }
    html_msg = format_radar_telegram_html(zone, recent, stats)
    return _send_telegram(html_msg, db_path=db_path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="NEXA RADAR — Bölge Uzmanı Günlük Tarayıcı")
    parser.add_argument("--run-all", action="store_true", help="Tüm aktif bölgeleri tara ve Telegram'a bildir")
    parser.add_argument("--max-pages", type=int, default=2)
    args = parser.parse_args()
    init_radar_db()
    if args.run_all:
        out = scan_all_active_zones(max_pages=args.max_pages, notify_telegram=True)
        print(json.dumps(out, ensure_ascii=False, indent=2))
    else:
        print(json.dumps({"ok": True, "zones": len(list_zones()), "presets": len(ANKARA_PRESET_ZONES)}, ensure_ascii=False))
