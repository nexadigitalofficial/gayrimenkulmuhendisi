#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEXA BUYER MATCHER & TELEGRAM ALERT ENGINE™
===============================================================================
SQLite-backed (nexa_crm.db) Buyer Request Persistence, Coldwell Banker VIP
Listing Aggregator, Weighted Real Estate Engineering Match Scorer, and
Telegram Alert Bot Dispatcher.

100% local & production-ready with zero Firebase dependency.
===============================================================================
"""
from __future__ import annotations

import glob
import html
import json
import os
import random
import re
import sqlite3
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "nexa_crm.db"
CACHED_CB_LISTINGS_PATH = BASE_DIR / "static" / "data" / "cached_cb_listings.json"
OFFICE_SNAPSHOTS_DIR = BASE_DIR / "data" / "office_snapshots"
VIP_TRACKER_SNAPSHOT_PATH = BASE_DIR / "data" / "vip_daily_tracker" / "latest_snapshot.json"
NEXA_DATABASE_PATH = BASE_DIR / "nexa_database.db"

DEFAULT_MIN_MATCH_SCORE = 55
VALID_STATUSES = ("Yeni", "Eşleşti", "Sunum Yapıldı", "Kapatıldı")
VALID_TRANSACTION_TYPES = ("satilik", "kiralik", "yatirim")

_TURKISH_CHAR_MAP = str.maketrans({
    "İ": "i",
    "I": "i",
    "ı": "i",
    "Ç": "c",
    "ç": "c",
    "Ğ": "g",
    "ğ": "g",
    "Ö": "o",
    "ö": "o",
    "Ş": "s",
    "ş": "s",
    "Ü": "u",
    "ü": "u",
})


# =============================================================================
# 1. TEXT, TURKISH & REAL ESTATE NORMALIZATION HELPERS
# =============================================================================

def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _load_dotenv() -> None:
    """Loads key=value pairs from .env into os.environ without overwriting existing vars."""
    env_path = BASE_DIR / ".env"
    if not env_path.exists():
        return
    try:
        for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v
    except Exception:
        pass


def normalize_turkish(text: Optional[str]) -> str:
    """Case-insensitive Turkish-aware ASCII normalization (ç/ğ/ı/İ/ö/ş/ü)."""
    if not text:
        return ""
    s = str(text).translate(_TURKISH_CHAR_MAP).lower()
    s = s.replace("\u0307", "")
    s = re.sub(r"[^a-z0-9+/\s-]", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def format_whatsapp_number(phone: Optional[str]) -> str:
    """Normalizes Turkish phone numbers to 905XXXXXXXXX format for https://wa.me/ links."""
    if not phone:
        return ""
    digits = re.sub(r"\D", "", str(phone))
    if not digits:
        return ""
    if digits.startswith("00"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        return "90" + digits[1:]
    if len(digits) == 10 and digits.startswith("5"):
        return "90" + digits
    if len(digits) == 12 and digits.startswith("90"):
        return digits
    return digits


def format_price_tl(amount: Optional[int]) -> str:
    """Formats integer TL amount as '7.450.000 ₺'."""
    if amount is None or amount <= 0:
        return "Belirtilmedi"
    return f"{int(amount):,}".replace(",", ".") + " ₺"


def parse_price_tl(val: Any) -> Optional[int]:
    """Parses price values like '₺7.450.000', '51.000 / ay', '5 Milyon TL', or integers."""
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        num = int(round(val))
        return num if num > 0 else None

    s = str(val).strip()
    if not s:
        return None

    # Handle "5 Milyon TL" / "7.5 Milyon" / "7,5 Milyon"
    m_mil = re.search(
        r"(\d+(?:[.,]\d+)?)\s*milyon",
        s.translate(_TURKISH_CHAR_MAP).lower().replace("\u0307", ""),
    )
    if m_mil:
        try:
            num = float(m_mil.group(1).replace(",", "."))
            return int(round(num * 1_000_000))
        except Exception:
            pass

    # If range like "4.500.000 - 6.000.000 TL", pick the first numeric token
    part = re.split(r"\s*[-–]\s*", s)[0]
    digits = re.sub(r"[^\d]", "", part)
    if not digits:
        digits = re.sub(r"[^\d]", "", s)
    if not digits:
        return None
    try:
        num = int(digits)
        return num if num > 0 else None
    except ValueError:
        return None


def parse_sqm(val: Any) -> Optional[int]:
    """Extracts square meter integer from strings like '150 m2(brüt)', '115 m² Brüt / 105 m² Net'."""
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        num = int(round(val))
        return num if num > 0 else None

    s = str(val).strip()
    if not s:
        return None

    m = re.search(r"(\d{2,5})\s*(?:m2|m²|mkare|metrekare)", s, re.IGNORECASE)
    if m:
        return int(m.group(1))

    m_plain = re.search(r"\b(\d{2,5})\b", s)
    if m_plain:
        num = int(m_plain.group(1))
        if 15 <= num <= 50000:
            return num
    return None


def extract_rooms_from_text(text: Optional[str]) -> str:
    """Extracts room count like '3+1', '4+1', '1+0' from listing fields or titles."""
    if not text:
        return ""
    s = str(text)
    m = re.search(r"\b(\d{1,2})\s*\+\s*(\d{1,2})\b", s)
    if m:
        return f"{m.group(1)}+{m.group(2)}"
    norm = normalize_turkish(s)
    if "studyo" in norm or "stüdyo" in s.lower():
        return "1+0"
    if "villa" in norm:
        return "Villa"
    return ""


def normalize_transaction_type(val: Optional[str], title: str = "", url: str = "") -> str:
    """Normalizes transaction type into 'satilik', 'kiralik', or 'yatirim'."""
    combined = normalize_turkish(f"{val or ''} {title or ''} {url or ''}")
    if "kiralik" in combined or "devren" in combined:
        return "kiralik"
    if "yatirim" in combined:
        return "yatirim"
    if "satilik" in combined:
        return "satilik"
    return ""


def normalize_property_type(val: Optional[str], title: str = "", url: str = "") -> str:
    """Normalizes property type into canonical Turkish real-estate labels."""
    raw_norm = normalize_turkish(val)
    title_norm = normalize_turkish(f"{title} {url}")

    # Title-specific overrides when source field defaults to generic 'Daire'
    if "villa" in raw_norm or "villa" in title_norm:
        return "Villa"
    if any(k in title_norm for k in ("ofis", "buro", "plaza")):
        return "Ofis"
    if any(k in raw_norm for k in ("ofis", "buro", "plaza")):
        return "Ofis"
    if any(k in raw_norm for k in ("arsa", "tarla", "imarli")) or any(
        k in title_norm for k in ("arsa", "tarla")
    ):
        return "Arsa"
    if any(k in raw_norm for k in ("ticari", "dukkan", "magaza", "cafe", "restoran", "bina")) or any(
        k in title_norm for k in ("ticari", "dukkan", "magaza", "burgerci", "restoran", "ticari bina")
    ):
        return "Ticari"
    if "rezidans" in raw_norm or "residence" in raw_norm or "rezidans" in title_norm:
        return "Rezidans"
    if "mustakil" in raw_norm or "mustakil" in title_norm:
        return "Müstakil Ev"
    if "daire" in raw_norm or "konut" in raw_norm or "daire" in title_norm or "loft" in title_norm:
        return "Daire"
    return (str(val).strip() if val else "")


def _ensure_list(val: Any) -> List[str]:
    """Converts list, JSON string, or comma-separated string to clean list[str]."""
    if val is None:
        return []
    if isinstance(val, (list, tuple, set)):
        return [str(x).strip() for x in val if str(x).strip()]
    if isinstance(val, str):
        s = val.strip()
        if not s:
            return []
        if s.startswith("["):
            try:
                parsed = json.loads(s)
                if isinstance(parsed, list):
                    return [str(x).strip() for x in parsed if str(x).strip()]
            except Exception:
                pass
        return [p.strip() for p in re.split(r"[,;/]+", s) if p.strip()]
    return [str(val).strip()]


def _safe_int(val: Any) -> Optional[int]:
    if val is None or val == "" or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        v = int(round(val))
        return v if v >= 0 else None
    parsed = parse_price_tl(val)
    return parsed


# =============================================================================
# 2. SQLITE DATABASE INITIALIZATION & CONNECTION (nexa_crm.db)
# =============================================================================

def _resolve_db_path(db_path: Optional[Union[str, Path]] = None) -> Path:
    return Path(db_path) if db_path is not None else Path(DB_PATH)


def _get_connection(db_path: Optional[Union[str, Path]] = None) -> sqlite3.Connection:
    path = _resolve_db_path(db_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), timeout=15)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
    except Exception:
        pass
    return conn


def init_buyer_db(db_path: Optional[Union[str, Path]] = None) -> Path:
    """Initializes buyer_requests, buyer_match_notifications, and buyer_portal_settings tables."""
    path = _resolve_db_path(db_path)
    conn = _get_connection(path)
    try:
        with conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS buyer_requests (
                    id TEXT PRIMARY KEY,
                    tracking_code TEXT UNIQUE NOT NULL,
                    full_name TEXT NOT NULL,
                    phone TEXT DEFAULT '',
                    whatsapp_phone TEXT DEFAULT '',
                    email TEXT DEFAULT '',
                    preferred_contact TEXT DEFAULT 'whatsapp',
                    transaction_type TEXT DEFAULT 'satilik',
                    property_types_json TEXT DEFAULT '[]',
                    locations_json TEXT DEFAULT '[]',
                    custom_location TEXT DEFAULT '',
                    min_price INTEGER,
                    max_price INTEGER,
                    rooms_json TEXT DEFAULT '[]',
                    min_sqm INTEGER,
                    max_sqm INTEGER,
                    building_age TEXT DEFAULT '',
                    features_json TEXT DEFAULT '[]',
                    urgency TEXT DEFAULT '',
                    notes TEXT DEFAULT '',
                    source TEXT DEFAULT 'website',
                    advisor_ref TEXT DEFAULT '',
                    status TEXT DEFAULT 'Yeni',
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS buyer_match_notifications (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    buyer_id TEXT NOT NULL,
                    listing_id TEXT NOT NULL,
                    match_score INTEGER NOT NULL,
                    listing_title TEXT DEFAULT '',
                    listing_url TEXT DEFAULT '',
                    notified_at TEXT NOT NULL,
                    channel TEXT NOT NULL DEFAULT 'telegram',
                    UNIQUE(buyer_id, listing_id)
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS buyer_portal_settings (
                    key TEXT PRIMARY KEY,
                    value TEXT DEFAULT '',
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.execute(
                """
                INSERT OR IGNORE INTO buyer_portal_settings (key, value, updated_at)
                VALUES ('min_match_score', ?, ?)
                """,
                (str(DEFAULT_MIN_MATCH_SCORE), _utc_now_iso()),
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_buyer_requests_status ON buyer_requests(status)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_buyer_requests_created ON buyer_requests(created_at)"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_buyer_notif_buyer ON buyer_match_notifications(buyer_id)"
            )
    finally:
        conn.close()
    return path


def _row_to_buyer_dict(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    property_types = _ensure_list(d.get("property_types_json"))
    locations = _ensure_list(d.get("locations_json"))
    rooms = _ensure_list(d.get("rooms_json"))
    features = _ensure_list(d.get("features_json"))
    wa_digits = format_whatsapp_number(d.get("whatsapp_phone") or d.get("phone"))
    return {
        "id": d["id"],
        "tracking_code": d["tracking_code"],
        "full_name": d.get("full_name") or "",
        "phone": d.get("phone") or "",
        "whatsapp_phone": d.get("whatsapp_phone") or d.get("phone") or "",
        "whatsapp_url": f"https://wa.me/{wa_digits}" if wa_digits else "",
        "email": d.get("email") or "",
        "preferred_contact": d.get("preferred_contact") or "whatsapp",
        "transaction_type": d.get("transaction_type") or "satilik",
        "property_types": property_types,
        "locations": locations,
        "custom_location": d.get("custom_location") or "",
        "min_price": d.get("min_price"),
        "max_price": d.get("max_price"),
        "rooms": rooms,
        "min_sqm": d.get("min_sqm"),
        "max_sqm": d.get("max_sqm"),
        "building_age": d.get("building_age") or "",
        "features": features,
        "urgency": d.get("urgency") or "",
        "notes": d.get("notes") or "",
        "source": d.get("source") or "website",
        "advisor_ref": d.get("advisor_ref") or "",
        "status": d.get("status") or "Yeni",
        "created_at": d.get("created_at") or "",
        "updated_at": d.get("updated_at") or "",
    }


def _generate_tracking_code(conn: sqlite3.Connection) -> str:
    for _ in range(25):
        code = f"NXA-ALC-{random.randint(1000, 9999)}"
        exists = conn.execute(
            "SELECT 1 FROM buyer_requests WHERE tracking_code = ?", (code,)
        ).fetchone()
        if not exists:
            return code
    return f"NXA-ALC-{uuid.uuid4().hex[:6].upper()}"


# =============================================================================
# 3. COLDWELL BANKER VIP LISTING AGGREGATOR
# =============================================================================

def _extract_district(loc: str) -> str:
    if not loc:
        return ""
    parts = [p.strip() for p in re.split(r"[,/|-]", loc) if p.strip()]
    if not parts:
        return ""
    # Skip city name "Ankara" if it's the first segment
    if len(parts) > 1 and normalize_turkish(parts[0]) in ("ankara", "istanbul", "mugla", "izmir"):
        return parts[1]
    return parts[0]


def _normalize_listing(raw: Dict[str, Any], source: str) -> Dict[str, Any]:
    lid = str(raw.get("id") or raw.get("cb_ilan_no") or "").strip()
    url = str(raw.get("url") or raw.get("link") or raw.get("cb_url") or "").strip()
    title = str(raw.get("title") or raw.get("name") or "").strip()

    # Fallback title from URL slug if missing
    if not title and url:
        m_slug = re.search(r"/ilan/([a-zA-Z0-9_-]+)-\d{6,12}/detay", url)
        if m_slug:
            title = m_slug.group(1).replace("-", " ").title()
        elif lid:
            title = f"Coldwell Banker VIP İlan #{lid}"

    if not lid:
        lid = uuid.uuid5(uuid.NAMESPACE_URL, url or title or str(random.random())).hex[:12]

    price_tl = (
        parse_price_tl(raw.get("price_tl"))
        or parse_price_tl(raw.get("price_numeric"))
        or parse_price_tl(raw.get("price_min"))
        or parse_price_tl(raw.get("raw_price"))
        or parse_price_tl(raw.get("price"))
        or parse_price_tl(raw.get("price_display"))
        or parse_price_tl(raw.get("price_str"))
    )

    loc_parts = [
        str(raw.get("location") or raw.get("loc") or "").strip(),
    ]
    ilce = str(raw.get("ilce") or raw.get("district") or "").strip()
    mahalle = str(raw.get("mahalle") or "").strip()
    il = str(raw.get("il") or "").strip()
    if not loc_parts[0] and (il or ilce or mahalle):
        loc_parts = [" / ".join([p for p in (il, ilce, mahalle) if p])]
    location = loc_parts[0]
    district = ilce or _extract_district(location)

    rooms_raw = str(raw.get("rooms") or raw.get("room_info") or "").strip()
    rooms = extract_rooms_from_text(rooms_raw) or extract_rooms_from_text(title) or rooms_raw

    sqm = (
        parse_sqm(raw.get("sqm"))
        or parse_sqm(raw.get("area"))
        or parse_sqm(raw.get("net_gross_area"))
        or parse_sqm(raw.get("room_info"))
        or parse_sqm(title)
    )

    tx_raw = raw.get("transaction_type") or raw.get("listing_type") or raw.get("type") or raw.get("status")
    transaction_type = normalize_transaction_type(tx_raw, title=title, url=url)

    pt_raw = raw.get("property_type") or raw.get("property_category") or raw.get("category")
    property_type = normalize_property_type(pt_raw, title=title, url=url)

    image_url = str(raw.get("image_url") or raw.get("img") or raw.get("cover_image_url") or "").strip()
    advisor = str(raw.get("advisor") or raw.get("advisor_name") or "Coldwell Banker VIP").strip()

    return {
        "id": lid,
        "title": title,
        "price_tl": price_tl,
        "price_display": format_price_tl(price_tl) if price_tl else str(raw.get("price") or raw.get("price_display") or "Fiyat Sorunuz"),
        "location": location,
        "district": district,
        "rooms": rooms,
        "sqm": sqm,
        "transaction_type": transaction_type,
        "property_type": property_type,
        "url": url,
        "image_url": image_url,
        "advisor": advisor,
        "source": source,
    }


def _dedupe_key(listing: Dict[str, Any]) -> Tuple[str, str]:
    lid = str(listing.get("id") or "").strip().lower()
    url = str(listing.get("url") or "").strip().lower().rstrip("/")
    url = re.sub(r"^https?://(www\.)?", "", url)
    return lid, url


def load_cb_vip_listings(
    cached_json_path: Optional[Union[str, Path]] = None,
    snapshots_dir: Optional[Union[str, Path]] = None,
    nexa_db_path: Optional[Union[str, Path]] = None,
    vip_tracker_snapshot_path: Optional[Union[str, Path]] = None,
) -> List[Dict[str, Any]]:
    """
    Aggregates and normalizes Coldwell Banker VIP listings from:
      1. static/data/cached_cb_listings.json
      2. Latest JSON snapshot in data/office_snapshots/
      3. nexa_database.db (projects / portfolios table)
      4. data/vip_daily_tracker/latest_snapshot.json (rich entries)
    Deduplicates cleanly by listing ID and normalized URL.
    """
    results: List[Dict[str, Any]] = []
    seen_ids: set = set()
    seen_urls: set = set()

    def _add(item: Dict[str, Any]) -> None:
        lid, norm_url = _dedupe_key(item)
        if lid and lid in seen_ids:
            return
        if norm_url and norm_url in seen_urls:
            return
        if lid:
            seen_ids.add(lid)
        if norm_url:
            seen_urls.add(norm_url)
        results.append(item)

    # 1. static/data/cached_cb_listings.json
    cb_json = Path(cached_json_path) if cached_json_path is not None else CACHED_CB_LISTINGS_PATH
    if cb_json.exists():
        try:
            data = json.loads(cb_json.read_text(encoding="utf-8"))
            items = data if isinstance(data, list) else data.get("listings", [])
            for raw in items:
                if isinstance(raw, dict):
                    _add(_normalize_listing(raw, source="cached_cb_vip"))
        except Exception:
            pass

    # 2. Latest snapshot in data/office_snapshots/
    snap_root = Path(snapshots_dir) if snapshots_dir is not None else OFFICE_SNAPSHOTS_DIR
    if snap_root.exists():
        try:
            candidates = [
                Path(p)
                for p in glob.glob(str(snap_root / "**" / "*.json"), recursive=True)
                if "diff" not in Path(p).name.lower()
            ]
            candidates.sort(key=lambda p: p.stat().st_mtime, reverse=True)
            for snap_file in candidates[:3]:
                try:
                    data = json.loads(snap_file.read_text(encoding="utf-8"))
                    raw_items: List[Dict[str, Any]] = []
                    if isinstance(data, list):
                        raw_items = [x for x in data if isinstance(x, dict)]
                    elif isinstance(data, dict):
                        if isinstance(data.get("listings_by_id"), dict):
                            raw_items = [
                                x for x in data["listings_by_id"].values() if isinstance(x, dict)
                            ]
                        elif isinstance(data.get("listings"), list):
                            raw_items = [x for x in data["listings"] if isinstance(x, dict)]
                    for raw in raw_items:
                        _add(_normalize_listing(raw, source="office_snapshot"))
                except Exception:
                    continue
        except Exception:
            pass

    # 3. nexa_database.db (projects / portfolios tables)
    db_file = Path(nexa_db_path) if nexa_db_path is not None else NEXA_DATABASE_PATH
    if db_file.exists():
        conn = None
        try:
            conn = sqlite3.connect(str(db_file), timeout=5)
            conn.row_factory = sqlite3.Row
            tables = {
                r[0]
                for r in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                ).fetchall()
            }
            for table_name in ("portfolios", "projects"):
                if table_name not in tables:
                    continue
                rows = conn.execute(f"SELECT * FROM {table_name}").fetchall()
                for row in rows:
                    rdict = dict(row)
                    _add(_normalize_listing(rdict, source=f"nexa_db:{table_name}"))
        except Exception:
            pass
        finally:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass

    # 4. data/vip_daily_tracker/latest_snapshot.json
    vip_snap = (
        Path(vip_tracker_snapshot_path)
        if vip_tracker_snapshot_path is not None
        else VIP_TRACKER_SNAPSHOT_PATH
    )
    if vip_snap.exists():
        try:
            data = json.loads(vip_snap.read_text(encoding="utf-8"))
            lbi = data.get("listings_by_id") if isinstance(data, dict) else None
            if isinstance(lbi, dict):
                for raw in lbi.values():
                    if isinstance(raw, dict):
                        _add(_normalize_listing(raw, source="vip_tracker"))
        except Exception:
            pass

    return results


# =============================================================================
# 4. WEIGHTED REAL ESTATE ENGINEERING MATCH SCORER (0-100)
# =============================================================================

def _parse_room_bedrooms(room_str: str) -> Optional[int]:
    m = re.search(r"(\d{1,2})\s*\+\s*(\d{1,2})", str(room_str or ""))
    if m:
        return int(m.group(1))
    return None


def _grade_from_score(score: int) -> str:
    if score >= 85:
        return "Mükemmel"
    if score >= 70:
        return "Yüksek"
    if score >= 55:
        return "Uygun"
    return "Düşük"


def score_listing_for_buyer(
    buyer: Dict[str, Any], listing: Dict[str, Any]
) -> Dict[str, Any]:
    """
    Weighted 0-100 Real Estate Engineering Match Scorer:
      - Bütçe (35 pts)
      - Lokasyon / Mahalle (25 pts)
      - Oda Sayısı (15 pts)
      - Metrekare (15 pts)
      - İşlem & Mülk Tipi (10 pts)
    Returns { score, grade, reasons, listing }.
    """
    reasons: List[str] = []

    price_tl = parse_price_tl(listing.get("price_tl"))
    listing_loc = str(listing.get("location") or "")
    listing_district = str(listing.get("district") or "")
    listing_title = str(listing.get("title") or "")
    listing_url = str(listing.get("url") or "")
    listing_rooms = str(listing.get("rooms") or "") or extract_rooms_from_text(listing_title)
    listing_sqm = parse_sqm(listing.get("sqm"))
    listing_tx = normalize_transaction_type(
        listing.get("transaction_type"), title=listing_title, url=listing_url
    )
    listing_pt = normalize_property_type(
        listing.get("property_type"), title=listing_title, url=listing_url
    )

    # Guard: bare tracker stubs with no price, no location, no rooms, no sqm, no type
    has_metadata = any([
        price_tl is not None,
        bool(listing_loc.strip()),
        bool(listing_district.strip()),
        bool(listing_rooms.strip()),
        listing_sqm is not None,
        bool(listing_tx),
        bool(listing_pt),
    ])
    if not has_metadata:
        return {
            "score": 0,
            "grade": "Düşük",
            "reasons": ["İlan detay verisi eksik"],
            "listing": listing,
        }

    total = 0.0

    # ------------------------------------------------------------------
    # 1. BÜTÇE (35 pts)
    # ------------------------------------------------------------------
    min_price = _safe_int(buyer.get("min_price"))
    max_price = _safe_int(buyer.get("max_price"))
    if min_price == 0:
        min_price = None
    if max_price == 0:
        max_price = None

    if min_price is None and max_price is None:
        total += 25
        reasons.append("Bütçe kriteri esnek")
    elif price_tl is None or price_tl <= 0:
        total += 15
        reasons.append("İlan fiyatı belirtilmemiş (nötr değerlendirme)")
    else:
        low = min_price if min_price is not None else 0
        high = max_price if max_price is not None else float("inf")
        if low <= price_tl <= high:
            total += 35
            reasons.append(f"Bütçe aralığına tam uyumlu ({format_price_tl(price_tl)})")
        else:
            flex_low = low * 0.85 if low > 0 else 0
            flex_high = high * 1.15 if high != float("inf") else float("inf")
            if flex_low <= price_tl <= flex_high:
                if price_tl < low and low > 0:
                    deviation = (low - price_tl) / low
                elif high != float("inf") and high > 0:
                    deviation = (price_tl - high) / high
                else:
                    deviation = 0.15
                # Linear map 0%..15% deviation -> 28..18 pts
                ratio = max(0.0, min(1.0, deviation / 0.15))
                pts = round(28 - 10 * ratio)
                total += pts
                reasons.append(f"Bütçe sınırına yakın (±%15 esneklik, {format_price_tl(price_tl)})")

    # ------------------------------------------------------------------
    # 2. LOKASYON / MAHALLE (25 pts)
    # ------------------------------------------------------------------
    buyer_locs = _ensure_list(buyer.get("locations"))
    custom_loc = str(buyer.get("custom_location") or "").strip()
    if custom_loc:
        buyer_locs.extend(_ensure_list(custom_loc))

    listing_geo_norm = normalize_turkish(
        f"{listing_loc} {listing_district} {listing_title} {listing_url}"
    )

    if not buyer_locs:
        total += 15
        reasons.append("Lokasyon tercihi esnek")
    else:
        matched_loc = ""
        partial_loc = ""
        for loc in buyer_locs:
            loc_norm = normalize_turkish(loc)
            if not loc_norm:
                continue
            if loc_norm in listing_geo_norm:
                matched_loc = loc
                break
            tokens = [t for t in loc_norm.split() if len(t) >= 3]
            if tokens and any(t in listing_geo_norm for t in tokens):
                partial_loc = loc

        if matched_loc:
            total += 25
            reasons.append(f"Hedef lokasyon eşleşmesi: {matched_loc}")
        elif partial_loc:
            total += 12
            reasons.append(f"Yakın bölge eşleşmesi: {partial_loc}")

    # ------------------------------------------------------------------
    # 3. ODA SAYISI (15 pts)
    # ------------------------------------------------------------------
    buyer_rooms = _ensure_list(buyer.get("rooms"))
    if not buyer_rooms:
        total += 10
    else:
        listing_room_norm = normalize_turkish(listing_rooms)
        listing_pt_norm = normalize_turkish(listing_pt)
        listing_beds = _parse_room_bedrooms(listing_rooms)

        exact_room = False
        near_room = False
        for r in buyer_rooms:
            r_norm = normalize_turkish(r)
            if not r_norm:
                continue
            if (r_norm == listing_room_norm) or (
                r_norm in ("villa", "studyo") and (r_norm in listing_room_norm or r_norm in listing_pt_norm)
            ):
                exact_room = True
                break
            r_beds = _parse_room_bedrooms(r)
            if r_beds is not None and listing_beds is not None and abs(r_beds - listing_beds) == 1:
                near_room = True

        if exact_room:
            total += 15
            reasons.append(f"Oda sayısı tam uyumlu ({listing_rooms or listing_pt})")
        elif near_room:
            total += 7
            reasons.append(f"Alternatif oda sayısı ({listing_rooms})")

    # ------------------------------------------------------------------
    # 4. METREKARE (15 pts)
    # ------------------------------------------------------------------
    min_sqm = _safe_int(buyer.get("min_sqm"))
    max_sqm = _safe_int(buyer.get("max_sqm"))
    if min_sqm == 0:
        min_sqm = None
    if max_sqm == 0:
        max_sqm = None

    if min_sqm is None and max_sqm is None:
        total += 10
    elif listing_sqm is None or listing_sqm <= 0:
        total += 6
    else:
        low_s = min_sqm if min_sqm is not None else 0
        high_s = max_sqm if max_sqm is not None else float("inf")
        if low_s <= listing_sqm <= high_s:
            total += 15
            reasons.append(f"Metrekare uyumlu ({listing_sqm} m²)")
        else:
            flex_low_s = low_s * 0.88 if low_s > 0 else 0
            flex_high_s = high_s * 1.12 if high_s != float("inf") else float("inf")
            if flex_low_s <= listing_sqm <= flex_high_s:
                total += 10
                reasons.append(f"Metrekare sınırına yakın (±%12, {listing_sqm} m²)")

    # ------------------------------------------------------------------
    # 5. İŞLEM & MÜLK TİPİ (10 pts)
    # ------------------------------------------------------------------
    buyer_tx = normalize_transaction_type(buyer.get("transaction_type"))
    if not buyer_tx:
        total += 3
    elif buyer_tx == listing_tx:
        total += 5
        reasons.append(f"İşlem tipi uyumlu ({'Satılık' if listing_tx == 'satilik' else 'Kiralık'})")
    elif buyer_tx == "yatirim" and listing_tx in ("satilik", "yatirim"):
        total += 5
        reasons.append("Yatırım kriterine uyumlu (Satılık)")

    buyer_pts = _ensure_list(buyer.get("property_types"))
    if not buyer_pts:
        total += 3
    else:
        buyer_pts_norm = [normalize_turkish(p) for p in buyer_pts if p]
        l_pt_norm = normalize_turkish(listing_pt)
        l_title_norm = normalize_turkish(listing_title)
        if l_pt_norm and any(p in l_pt_norm or l_pt_norm in p for p in buyer_pts_norm):
            total += 5
            reasons.append(f"Mülk tipi uyumlu ({listing_pt})")
        elif any(p in l_title_norm for p in buyer_pts_norm):
            total += 5
            reasons.append(f"Mülk tipi uyumlu ({listing_pt or buyer_pts[0]})")

    final_score = max(0, min(100, int(round(total))))
    return {
        "score": final_score,
        "grade": _grade_from_score(final_score),
        "reasons": reasons,
        "listing": listing,
    }


def match_buyer_against_cb_vip(
    buyer: Dict[str, Any],
    listings: Optional[Sequence[Dict[str, Any]]] = None,
    min_score: Optional[int] = None,
    limit: int = 10,
    db_path: Optional[Union[str, Path]] = None,
) -> List[Dict[str, Any]]:
    """Scores all CB VIP listings for a buyer and returns top matches sorted descending."""
    pool = list(listings) if listings is not None else load_cb_vip_listings()
    if min_score is None:
        min_score = get_telegram_config(db_path=db_path).get(
            "min_match_score", DEFAULT_MIN_MATCH_SCORE
        )

    scored = [score_listing_for_buyer(buyer, item) for item in pool]
    scored.sort(key=lambda m: (m["score"], m["listing"].get("price_tl") or 0), reverse=True)
    filtered = [m for m in scored if m["score"] >= int(min_score)]
    return filtered[:limit] if limit and limit > 0 else filtered


# =============================================================================
# 5. TELEGRAM BOT DISPATCHER & RICH HTML FORMATTERS
# =============================================================================

def _mask_token(token: str) -> str:
    if not token:
        return ""
    if len(token) <= 10:
        return "*" * len(token)
    return f"{token[:6]}...{token[-4:]}"


def _get_setting(conn: sqlite3.Connection, key: str) -> Optional[str]:
    row = conn.execute(
        "SELECT value FROM buyer_portal_settings WHERE key = ?", (key,)
    ).fetchone()
    return str(row["value"]) if row and row["value"] is not None else None


def _get_raw_telegram_credentials(
    db_path: Optional[Union[str, Path]] = None,
) -> Tuple[str, str, int]:
    _load_dotenv()
    env_token = (os.environ.get("TELEGRAM_BOT_TOKEN") or "").strip()
    env_chat = (os.environ.get("TELEGRAM_CHAT_ID") or "").strip()

    db_token = ""
    db_chat = ""
    min_score = DEFAULT_MIN_MATCH_SCORE

    path = _resolve_db_path(db_path)
    init_buyer_db(path)
    conn = _get_connection(path)
    try:
        db_token = (_get_setting(conn, "telegram_bot_token") or "").strip()
        db_chat = (_get_setting(conn, "telegram_chat_id") or "").strip()
        ms_raw = _get_setting(conn, "min_match_score")
        if ms_raw is not None and str(ms_raw).strip().isdigit():
            min_score = max(1, min(100, int(str(ms_raw).strip())))
    finally:
        conn.close()

    token = db_token or env_token
    chat_id = db_chat or env_chat
    return token, chat_id, min_score


def get_telegram_config(db_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    """Returns Telegram bot configuration status with masked token."""
    token, chat_id, min_score = _get_raw_telegram_credentials(db_path=db_path)
    return {
        "configured": bool(token and chat_id),
        "bot_token_masked": _mask_token(token),
        "chat_id": chat_id,
        "min_match_score": min_score,
    }


def save_telegram_config(
    bot_token: Optional[str] = None,
    chat_id: Optional[str] = None,
    min_match_score: Optional[int] = None,
    db_path: Optional[Union[str, Path]] = None,
) -> Dict[str, Any]:
    """Saves optional Telegram bot overrides & min_match_score into SQLite."""
    path = _resolve_db_path(db_path)
    init_buyer_db(path)
    now = _utc_now_iso()
    conn = _get_connection(path)
    try:
        with conn:
            if bot_token is not None:
                cleaned = str(bot_token).strip()
                # Ignore masked token echoed back from UI
                if "..." not in cleaned:
                    conn.execute(
                        """
                        INSERT INTO buyer_portal_settings (key, value, updated_at)
                        VALUES ('telegram_bot_token', ?, ?)
                        ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                        """,
                        (cleaned, now),
                    )
            if chat_id is not None:
                conn.execute(
                    """
                    INSERT INTO buyer_portal_settings (key, value, updated_at)
                    VALUES ('telegram_chat_id', ?, ?)
                    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                    """,
                    (str(chat_id).strip(), now),
                )
            if min_match_score is not None:
                score_val = max(1, min(100, int(min_match_score)))
                conn.execute(
                    """
                    INSERT INTO buyer_portal_settings (key, value, updated_at)
                    VALUES ('min_match_score', ?, ?)
                    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                    """,
                    (str(score_val), now),
                )
    finally:
        conn.close()

    return {"ok": True, "config": get_telegram_config(db_path=path)}


def send_telegram_message(
    html_text: str,
    db_path: Optional[Union[str, Path]] = None,
    bot_token: Optional[str] = None,
    chat_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Sends an HTML-formatted message via Telegram Bot API using a proxy-free urllib opener.
    Never raises on unconfigured credentials or network errors.
    """
    cfg_token, cfg_chat, _ = _get_raw_telegram_credentials(db_path=db_path)
    token = (bot_token or cfg_token or "").strip()
    target_chat = (chat_id or cfg_chat or "").strip()

    if not token or not target_chat:
        return {
            "ok": False,
            "detail": "Telegram bot token veya chat_id yapılandırılmamış.",
        }

    url = f"https://api.telegram.org/bot{token}/sendMessage"
    payload = json.dumps(
        {
            "chat_id": target_chat,
            "text": html_text[:4090],
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "NEXA-Buyer-Bot/1.0"},
        method="POST",
    )
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=12) as resp:
            body = resp.read().decode("utf-8", errors="replace")
            parsed = json.loads(body) if body else {}
            if parsed.get("ok"):
                return {"ok": True, "detail": "Telegram mesajı başarıyla gönderildi."}
            return {
                "ok": False,
                "detail": str(parsed.get("description") or f"Telegram API yanıtı: {body[:200]}"),
            }
    except urllib.error.HTTPError as e:
        try:
            err_body = e.read().decode("utf-8", errors="replace")
        except Exception:
            err_body = str(e)
        return {"ok": False, "detail": f"HTTP {e.code}: {err_body[:200]}"}
    except Exception as e:
        return {"ok": False, "detail": f"Telegram bağlantı hatası: {e}"}


def _buyer_criteria_summary_lines(buyer: Dict[str, Any]) -> List[str]:
    tx_map = {"satilik": "Satılık", "kiralik": "Kiralık", "yatirim": "Yatırım"}
    tx_label = tx_map.get(normalize_transaction_type(buyer.get("transaction_type")), "Satılık")
    pts = ", ".join(_ensure_list(buyer.get("property_types"))) or "Tümü"
    locs = _ensure_list(buyer.get("locations"))
    if buyer.get("custom_location"):
        locs.append(str(buyer["custom_location"]))
    loc_label = ", ".join(locs) or "Esnek"

    min_p = _safe_int(buyer.get("min_price"))
    max_p = _safe_int(buyer.get("max_price"))
    if min_p and max_p:
        budget = f"{format_price_tl(min_p)} – {format_price_tl(max_p)}"
    elif max_p:
        budget = f"En fazla {format_price_tl(max_p)}"
    elif min_p:
        budget = f"En az {format_price_tl(min_p)}"
    else:
        budget = "Esnek"

    rooms = ", ".join(_ensure_list(buyer.get("rooms"))) or "Farketmez"
    min_s = _safe_int(buyer.get("min_sqm"))
    max_s = _safe_int(buyer.get("max_sqm"))
    if min_s and max_s:
        sqm_label = f"{min_s}–{max_s} m²"
    elif min_s:
        sqm_label = f"Min {min_s} m²"
    elif max_s:
        sqm_label = f"Max {max_s} m²"
    else:
        sqm_label = "Esnek"

    lines = [
        f"• <b>İşlem / Tip:</b> {html.escape(tx_label)} • {html.escape(pts)}",
        f"• <b>Bölgeler:</b> {html.escape(loc_label)}",
        f"• <b>Bütçe:</b> {html.escape(budget)}",
        f"• <b>Oda / m²:</b> {html.escape(rooms)} • {html.escape(sqm_label)}",
    ]
    if buyer.get("urgency"):
        lines.append(f"• <b>Aciliyet:</b> {html.escape(str(buyer['urgency']))}")
    if buyer.get("notes"):
        lines.append(f"• <b>Not:</b> {html.escape(str(buyer['notes'])[:220])}")
    return lines


def _format_match_item_html(idx: int, match: Dict[str, Any]) -> str:
    lst = match.get("listing") or {}
    title = html.escape(str(lst.get("title") or "CB VIP İlanı"))
    price = html.escape(
        format_price_tl(lst.get("price_tl"))
        if lst.get("price_tl")
        else str(lst.get("price_display") or "Fiyat Sorunuz")
    )
    loc = html.escape(str(lst.get("location") or lst.get("district") or ""))
    url = str(lst.get("url") or "").strip()
    score = int(match.get("score") or 0)
    grade = html.escape(str(match.get("grade") or _grade_from_score(score)))
    reasons = [html.escape(str(r)) for r in (match.get("reasons") or [])[:2]]

    title_part = f'<a href="{html.escape(url, quote=True)}">{title}</a>' if url else title
    loc_part = f" | 📍 {loc}" if loc else ""
    reason_part = f"\n   <i>{' • '.join(reasons)}</i>" if reasons else ""
    return f"{idx}. <b>%{score} ({grade})</b> — {title_part}\n   💰 {price}{loc_part}{reason_part}"


def format_new_buyer_telegram_html(
    buyer: Dict[str, Any], matches: Sequence[Dict[str, Any]]
) -> str:
    """Builds rich Turkish HTML Telegram alert for a newly submitted buyer request."""
    name = html.escape(str(buyer.get("full_name") or "İsimsiz Alıcı"))
    code = html.escape(str(buyer.get("tracking_code") or ""))
    phone_raw = str(buyer.get("whatsapp_phone") or buyer.get("phone") or "").strip()
    wa_digits = format_whatsapp_number(phone_raw)

    header = [
        "🎯 <b>YENİ ALICI TALEBİ — NEXA CRM</b>",
        f"🔖 <b>Takip Kodu:</b> <code>{code}</code>",
        f"👤 <b>Alıcı:</b> {name}",
    ]
    if phone_raw:
        if wa_digits:
            header.append(
                f'📱 <b>İletişim:</b> {html.escape(phone_raw)} — <a href="https://wa.me/{wa_digits}">WhatsApp ile Yaz</a>'
            )
        else:
            header.append(f"📱 <b>İletişim:</b> {html.escape(phone_raw)}")

    criteria = ["", "📋 <b>Alıcı Kriterleri:</b>"] + _buyer_criteria_summary_lines(buyer)

    top_matches = list(matches)[:3]
    match_lines = [""]
    if top_matches:
        match_lines.append(f"🏆 <b>Coldwell Banker VIP Eşleşmeleri (İlk {len(top_matches)}):</b>")
        for i, m in enumerate(top_matches, 1):
            match_lines.append(_format_match_item_html(i, m))
    else:
        match_lines.append(
            "🔎 <i>Şu an eşik üstü CB VIP eşleşmesi yok; günlük otomatik tarama yeni ilanları anında bildirecek.</i>"
        )

    return "\n".join(header + criteria + match_lines)


def format_new_match_telegram_html(
    buyer: Dict[str, Any], new_matches: Sequence[Dict[str, Any]]
) -> str:
    """Builds rich Turkish HTML Telegram alert when new CB VIP listings match an active buyer."""
    name = html.escape(str(buyer.get("full_name") or "Alıcı"))
    code = html.escape(str(buyer.get("tracking_code") or ""))
    phone_raw = str(buyer.get("whatsapp_phone") or buyer.get("phone") or "").strip()
    wa_digits = format_whatsapp_number(phone_raw)

    lines = [
        "⚡ <b>YENİ CB VIP PORTFÖY EŞLEŞMESİ!</b>",
        f"👤 <b>Alıcı:</b> {name} (<code>{code}</code>)",
    ]
    if wa_digits:
        lines.append(
            f'💬 <a href="https://wa.me/{wa_digits}">Alıcıya WhatsApp\'tan Ulaş ({html.escape(phone_raw)})</a>'
        )
    lines.append("")
    lines.append(f"🏠 <b>Yeni Eşleşen İlanlar ({len(new_matches)}):</b>")
    for i, m in enumerate(list(new_matches)[:5], 1):
        lines.append(_format_match_item_html(i, m))
    return "\n".join(lines)


# =============================================================================
# 6. PUBLIC CRUD, MATCH SWEEP & MANUAL TELEGRAM TRIGGERS
# =============================================================================

def _record_notifications(
    conn: sqlite3.Connection,
    buyer_id: str,
    matches: Sequence[Dict[str, Any]],
    channel: str = "telegram",
) -> int:
    now = _utc_now_iso()
    inserted = 0
    for m in matches:
        lst = m.get("listing") or {}
        lid = str(lst.get("id") or "").strip()
        if not lid:
            continue
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO buyer_match_notifications
                (buyer_id, listing_id, match_score, listing_title, listing_url, notified_at, channel)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                buyer_id,
                lid,
                int(m.get("score") or 0),
                str(lst.get("title") or ""),
                str(lst.get("url") or ""),
                now,
                channel,
            ),
        )
        if cur.rowcount and cur.rowcount > 0:
            inserted += 1
    return inserted


def create_buyer_request(
    payload: Dict[str, Any],
    notify_telegram: bool = True,
    db_path: Optional[Union[str, Path]] = None,
    listings: Optional[Sequence[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Persists a new buyer request, scores against CB VIP listings, records
    notified matches in buyer_match_notifications, and dispatches Telegram alert.
    """
    path = _resolve_db_path(db_path)
    init_buyer_db(path)

    full_name = str(
        payload.get("full_name") or payload.get("name") or payload.get("ad_soyad") or ""
    ).strip()
    if not full_name:
        return {"ok": False, "error": "Ad Soyad alanı zorunludur."}

    phone = str(payload.get("phone") or payload.get("telefon") or "").strip()
    whatsapp_phone = str(
        payload.get("whatsapp_phone") or payload.get("whatsapp") or phone
    ).strip()
    email = str(payload.get("email") or "").strip()
    preferred_contact = str(payload.get("preferred_contact") or "whatsapp").strip().lower()
    transaction_type = (
        normalize_transaction_type(payload.get("transaction_type")) or "satilik"
    )
    property_types = _ensure_list(
        payload.get("property_types") if "property_types" in payload else payload.get("property_type")
    )
    locations = _ensure_list(
        payload.get("locations") if "locations" in payload else payload.get("location")
    )
    custom_location = str(payload.get("custom_location") or "").strip()
    min_price = _safe_int(
        payload.get("min_price") if "min_price" in payload else payload.get("budget_min")
    )
    max_price = _safe_int(
        payload.get("max_price") if "max_price" in payload else payload.get("budget_max")
    )
    rooms = _ensure_list(payload.get("rooms"))
    min_sqm = _safe_int(payload.get("min_sqm"))
    max_sqm = _safe_int(payload.get("max_sqm"))
    building_age = str(payload.get("building_age") or "").strip()
    features = _ensure_list(payload.get("features"))
    urgency = str(payload.get("urgency") or "").strip()
    notes = str(payload.get("notes") or "").strip()
    source = str(payload.get("source") or "website").strip().lower()
    advisor_ref = str(payload.get("advisor_ref") or payload.get("ref") or "").strip()

    now = _utc_now_iso()
    buyer_id = uuid.uuid4().hex[:12]

    conn = _get_connection(path)
    try:
        tracking_code = _generate_tracking_code(conn)
        with conn:
            conn.execute(
                """
                INSERT INTO buyer_requests (
                    id, tracking_code, full_name, phone, whatsapp_phone, email,
                    preferred_contact, transaction_type, property_types_json,
                    locations_json, custom_location, min_price, max_price,
                    rooms_json, min_sqm, max_sqm, building_age, features_json,
                    urgency, notes, source, advisor_ref, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, ?,
                    ?, ?, ?,
                    ?, ?, ?, ?,
                    ?, ?, ?, ?, ?,
                    ?, ?, ?, ?, ?, ?, ?
                )
                """,
                (
                    buyer_id,
                    tracking_code,
                    full_name,
                    phone,
                    whatsapp_phone,
                    email,
                    preferred_contact,
                    transaction_type,
                    json.dumps(property_types, ensure_ascii=False),
                    json.dumps(locations, ensure_ascii=False),
                    custom_location,
                    min_price,
                    max_price,
                    json.dumps(rooms, ensure_ascii=False),
                    min_sqm,
                    max_sqm,
                    building_age,
                    json.dumps(features, ensure_ascii=False),
                    urgency,
                    notes,
                    source,
                    advisor_ref,
                    "Yeni",
                    now,
                    now,
                ),
            )
        row = conn.execute(
            "SELECT * FROM buyer_requests WHERE id = ?", (buyer_id,)
        ).fetchone()
        buyer = _row_to_buyer_dict(row)
    finally:
        conn.close()

    matches = match_buyer_against_cb_vip(
        buyer, listings=listings, limit=10, db_path=path
    )

    if matches:
        conn = _get_connection(path)
        try:
            with conn:
                conn.execute(
                    "UPDATE buyer_requests SET status = 'Eşleşti', updated_at = ? WHERE id = ?",
                    (_utc_now_iso(), buyer_id),
                )
                _record_notifications(conn, buyer_id, matches[:5], channel="telegram")
            buyer["status"] = "Eşleşti"
        finally:
            conn.close()

    tg_result: Dict[str, Any] = {"ok": False, "detail": "Bildirim devre dışı."}
    if notify_telegram:
        html_msg = format_new_buyer_telegram_html(buyer, matches)
        tg_result = send_telegram_message(html_msg, db_path=path)

    return {
        "ok": True,
        "tracking_code": buyer["tracking_code"],
        "buyer": buyer,
        "matches": matches,
        "match_count": len(matches),
        "telegram": tg_result,
    }


def get_buyer_request(
    buyer_id: str,
    include_matches: bool = True,
    db_path: Optional[Union[str, Path]] = None,
    listings: Optional[Sequence[Dict[str, Any]]] = None,
) -> Optional[Dict[str, Any]]:
    path = _resolve_db_path(db_path)
    init_buyer_db(path)
    conn = _get_connection(path)
    try:
        row = conn.execute(
            "SELECT * FROM buyer_requests WHERE id = ? OR tracking_code = ?",
            (buyer_id, buyer_id),
        ).fetchone()
        if not row:
            return None
        buyer = _row_to_buyer_dict(row)
    finally:
        conn.close()

    if include_matches:
        matches = match_buyer_against_cb_vip(buyer, listings=listings, limit=10, db_path=path)
        buyer["matches"] = matches
        buyer["match_count"] = len(matches)
    return buyer


def list_buyer_requests(
    include_matches: bool = True,
    db_path: Optional[Union[str, Path]] = None,
    listings: Optional[Sequence[Dict[str, Any]]] = None,
) -> List[Dict[str, Any]]:
    """Returns all buyer requests sorted newest-first, optionally enriched with top CB VIP matches."""
    path = _resolve_db_path(db_path)
    init_buyer_db(path)
    conn = _get_connection(path)
    try:
        rows = conn.execute(
            "SELECT * FROM buyer_requests ORDER BY created_at DESC, rowid DESC"
        ).fetchall()
        buyers = [_row_to_buyer_dict(r) for r in rows]
    finally:
        conn.close()

    if include_matches and buyers:
        pool = list(listings) if listings is not None else load_cb_vip_listings()
        min_score = get_telegram_config(db_path=path).get(
            "min_match_score", DEFAULT_MIN_MATCH_SCORE
        )
        for b in buyers:
            matches = match_buyer_against_cb_vip(
                b, listings=pool, min_score=min_score, limit=8, db_path=path
            )
            b["matches"] = matches
            b["match_count"] = len(matches)
    return buyers


def update_buyer_request(
    buyer_id: str,
    patch: Dict[str, Any],
    db_path: Optional[Union[str, Path]] = None,
) -> Dict[str, Any]:
    """Updates allowed fields on an existing buyer request."""
    path = _resolve_db_path(db_path)
    init_buyer_db(path)

    updates: Dict[str, Any] = {}
    simple_str_fields = (
        "full_name",
        "phone",
        "whatsapp_phone",
        "email",
        "preferred_contact",
        "custom_location",
        "building_age",
        "urgency",
        "notes",
        "source",
        "advisor_ref",
    )
    for f in simple_str_fields:
        if f in patch and patch[f] is not None:
            updates[f] = str(patch[f]).strip()

    if "status" in patch and patch["status"] is not None:
        st = str(patch["status"]).strip()
        if st in VALID_STATUSES:
            updates["status"] = st

    if "transaction_type" in patch and patch["transaction_type"] is not None:
        tx = normalize_transaction_type(patch["transaction_type"])
        if tx:
            updates["transaction_type"] = tx

    for json_field, col in (
        ("property_types", "property_types_json"),
        ("locations", "locations_json"),
        ("rooms", "rooms_json"),
        ("features", "features_json"),
    ):
        if json_field in patch and patch[json_field] is not None:
            updates[col] = json.dumps(_ensure_list(patch[json_field]), ensure_ascii=False)

    for int_field in ("min_price", "max_price", "min_sqm", "max_sqm"):
        if int_field in patch:
            updates[int_field] = _safe_int(patch[int_field])

    conn = _get_connection(path)
    try:
        existing = conn.execute(
            "SELECT * FROM buyer_requests WHERE id = ?", (buyer_id,)
        ).fetchone()
        if not existing:
            return {"ok": False, "error": "Alıcı talebi bulunamadı."}

        updates["updated_at"] = _utc_now_iso()
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        values = list(updates.values()) + [buyer_id]
        with conn:
            conn.execute(f"UPDATE buyer_requests SET {set_clause} WHERE id = ?", values)
        row = conn.execute(
            "SELECT * FROM buyer_requests WHERE id = ?", (buyer_id,)
        ).fetchone()
        return {"ok": True, "buyer": _row_to_buyer_dict(row)}
    finally:
        conn.close()


def delete_buyer_request(
    buyer_id: str, db_path: Optional[Union[str, Path]] = None
) -> Dict[str, Any]:
    """Deletes a buyer request and its notification history."""
    path = _resolve_db_path(db_path)
    init_buyer_db(path)
    conn = _get_connection(path)
    try:
        with conn:
            conn.execute(
                "DELETE FROM buyer_match_notifications WHERE buyer_id = ?", (buyer_id,)
            )
            cur = conn.execute("DELETE FROM buyer_requests WHERE id = ?", (buyer_id,))
            if cur.rowcount == 0:
                return {"ok": False, "error": "Alıcı talebi bulunamadı."}
        return {"ok": True, "deleted_id": buyer_id}
    finally:
        conn.close()


def run_cb_vip_match_sweep(
    min_score: Optional[int] = None,
    notify_telegram: bool = True,
    db_path: Optional[Union[str, Path]] = None,
    listings: Optional[Sequence[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Checks ALL active buyers (status != 'Kapatıldı') against ALL CB VIP listings,
    finds any matches >= min_score not yet recorded in buyer_match_notifications,
    persists them, and dispatches Telegram alerts without duplicates.
    """
    path = _resolve_db_path(db_path)
    init_buyer_db(path)

    if min_score is None:
        min_score = get_telegram_config(db_path=path).get(
            "min_match_score", DEFAULT_MIN_MATCH_SCORE
        )
    threshold = int(min_score)

    pool = list(listings) if listings is not None else load_cb_vip_listings()
    conn = _get_connection(path)
    try:
        rows = conn.execute(
            "SELECT * FROM buyer_requests WHERE status != 'Kapatıldı' ORDER BY created_at DESC"
        ).fetchall()
        active_buyers = [_row_to_buyer_dict(r) for r in rows]

        notified_pairs = {
            (r["buyer_id"], r["listing_id"])
            for r in conn.execute(
                "SELECT buyer_id, listing_id FROM buyer_match_notifications"
            ).fetchall()
        }
    finally:
        conn.close()

    new_matches_total = 0
    alerts_sent = 0
    details: List[Dict[str, Any]] = []

    for buyer in active_buyers:
        matches = match_buyer_against_cb_vip(
            buyer, listings=pool, min_score=threshold, limit=15, db_path=path
        )
        fresh = [
            m
            for m in matches
            if (buyer["id"], str((m.get("listing") or {}).get("id") or ""))
            not in notified_pairs
        ]
        if not fresh:
            continue

        conn = _get_connection(path)
        try:
            with conn:
                inserted = _record_notifications(conn, buyer["id"], fresh, channel="telegram")
                if buyer["status"] == "Yeni" and inserted > 0:
                    conn.execute(
                        "UPDATE buyer_requests SET status = 'Eşleşti', updated_at = ? WHERE id = ?",
                        (_utc_now_iso(), buyer["id"]),
                    )
        finally:
            conn.close()

        for m in fresh:
            notified_pairs.add((buyer["id"], str((m.get("listing") or {}).get("id") or "")))

        new_matches_total += len(fresh)

        tg_res: Dict[str, Any] = {"ok": False, "detail": "Bildirim devre dışı."}
        if notify_telegram:
            html_msg = format_new_match_telegram_html(buyer, fresh)
            tg_res = send_telegram_message(html_msg, db_path=path)
            if tg_res.get("ok"):
                alerts_sent += 1

        details.append(
            {
                "buyer_id": buyer["id"],
                "tracking_code": buyer["tracking_code"],
                "full_name": buyer["full_name"],
                "new_matches_count": len(fresh),
                "top_score": fresh[0]["score"] if fresh else 0,
                "telegram": tg_res,
            }
        )

    return {
        "ok": True,
        "min_score": threshold,
        "buyers_checked": len(active_buyers),
        "listings_checked": len(pool),
        "new_matches_count": new_matches_total,
        "alerts_sent": alerts_sent,
        "details": details,
    }


def send_buyer_matches_to_telegram(
    buyer_id: str,
    db_path: Optional[Union[str, Path]] = None,
    listings: Optional[Sequence[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Manually pushes a buyer's top CB VIP matches to Telegram from CRM."""
    path = _resolve_db_path(db_path)
    buyer = get_buyer_request(buyer_id, include_matches=True, db_path=path, listings=listings)
    if not buyer:
        return {"ok": False, "error": "Alıcı talebi bulunamadı."}

    matches = buyer.get("matches") or []
    html_msg = format_new_buyer_telegram_html(buyer, matches)
    tg_res = send_telegram_message(html_msg, db_path=path)

    if matches:
        conn = _get_connection(path)
        try:
            with conn:
                _record_notifications(conn, buyer["id"], matches[:5], channel="telegram")
        finally:
            conn.close()

    return {
        "ok": bool(tg_res.get("ok")),
        "buyer_id": buyer["id"],
        "tracking_code": buyer["tracking_code"],
        "matches_count": len(matches),
        "telegram": tg_res,
    }


def send_telegram_test(db_path: Optional[Union[str, Path]] = None) -> Dict[str, Any]:
    """Sends a clean connectivity test message to the configured Telegram bot."""
    path = _resolve_db_path(db_path)
    cfg = get_telegram_config(db_path=path)
    listings_count = len(load_cb_vip_listings())
    html_msg = (
        "✅ <b>NEXA Alıcı Eşleştirme & Telegram Botu Aktif!</b>\n"
        f"🕒 <b>Zaman:</b> {html.escape(_utc_now_iso())}\n"
        f"🏠 <b>Aktif CB VIP İlan Havuzu:</b> {listings_count} ilan\n"
        f"🎯 <b>Eşleşme Eşiği:</b> %{cfg['min_match_score']}\n"
        "<i>Yeni alıcı talepleri ve günlük CB VIP portföy eşleşmeleri anlık olarak bu kanala iletilecektir.</i>"
    )
    tg_res = send_telegram_message(html_msg, db_path=path)
    return {
        "ok": bool(tg_res.get("ok")),
        "detail": tg_res.get("detail", ""),
        "config": cfg,
    }
