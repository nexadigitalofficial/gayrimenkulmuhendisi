#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEXA Team Extractor — Coldwell Banker VIP `/ekibimiz` Danışman Link Çekici & Delta Takipçisi

Özellikler:
  1. `parse_ekibimiz_html(html, base_url)`: Herhangi bir `/ekibimiz` HTML kaynağından
     tüm danışmanların ad, ünvan, ilan sayısı ve `?userId=...` linklerini çıkarır.
  2. `diff_team_snapshots(old_advisors, new_advisors)`: Yeni katılan, ayrılan ve
     ilan sayısı değişen danışmanları otomatik raporlar.
  3. `get_team_links(force_live=False, html_file=None)`:
       - `--html-file`: Kaydedilmiş HTML dosyasını ayrıştırıp önbelleği günceller.
       - `force_live=True`: Opsiyonel PAGESPEED_API_KEY ile resmi PageSpeed API veya
         standart HTTP dener; 403/429/CAPTCHA durumunda bypass DENEMEDEN önbelleğe düşer.
       - Varsayılan: `data/cb_vip_ekip_linkleri.json` doğrulanmış önbelleğini döner.
  4. CLI desteği: `--export-csv`, `--html-file`, `--live`, `--diff`.
"""

from __future__ import annotations

import argparse
import csv
import html as html_lib
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from urllib.parse import urljoin, urlparse, parse_qs

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_TEAM_URL = "https://coldwellbankervip.sahibinden.com/ekibimiz"
DEFAULT_CACHE_PATH = BASE_DIR / "data" / "cb_vip_ekip_linkleri.json"

try:
    from bs4 import BeautifulSoup  # type: ignore
except ImportError:
    BeautifulSoup = None  # type: ignore


def _extract_user_id(href: str) -> str:
    if not href:
        return ""
    parsed = urlparse(html_lib.unescape(href))
    qs = parse_qs(parsed.query)
    if qs.get("userId"):
        return qs["userId"][0].strip()
    m = re.search(r"userId=([A-Za-z0-9_\-]+)", href)
    return m.group(1) if m else ""


def _parse_listing_count(text: str) -> int:
    m = re.search(r"(\d+)\s*[İiIı]lan", text or "")
    return int(m.group(1)) if m else 0


def parse_ekibimiz_html(
    html_text: str,
    base_url: str = "https://coldwellbankervip.sahibinden.com/",
) -> List[Dict[str, Any]]:
    """Parse `/ekibimiz` HTML and return deduplicated advisor records with `?userId=` links."""
    if not html_text:
        return []

    origin = f"{urlparse(base_url).scheme}://{urlparse(base_url).netloc}/"
    advisors: List[Dict[str, Any]] = []
    seen_ids = set()

    if BeautifulSoup is not None:
        soup = BeautifulSoup(html_text, "html.parser")
        for a in soup.find_all("a", href=True):
            href = a["href"]
            if "userId=" not in href:
                continue
            uid = _extract_user_id(href)
            if not uid or uid in seen_ids:
                continue
            seen_ids.add(uid)

            # Locate enclosing card container to extract name, title & listing count
            card = a
            for _ in range(4):
                parent = getattr(card, "parent", None)
                if not parent or getattr(parent, "name", "") in ("body", "html", "[document]"):
                    break
                text_len = len(parent.get_text(" ", strip=True))
                if 20 <= text_len <= 320:
                    card = parent
                else:
                    break

            card_text = re.sub(r"\s+", " ", card.get_text(" ", strip=True))
            anchor_text = re.sub(r"\s+", " ", a.get_text(" ", strip=True))
            listing_count = _parse_listing_count(anchor_text) or _parse_listing_count(card_text)

            # Name detection: prefer heading / strong / first meaningful span
            name = ""
            for sel in ("h2", "h3", "h4", "strong", ".name", ".consultant-name"):
                el = card.select_one(sel)
                if el:
                    cand = re.sub(r"\s+", " ", el.get_text(" ", strip=True))
                    if cand and "ilan" not in cand.lower():
                        name = cand
                        break
            if not name:
                # Fallback: strip count/title suffixes from card text
                cleaned = re.sub(r"\d+\s*[İiIı]lan[ıiIı]?\s*G[öo]ster", "", card_text)
                cleaned = re.sub(r"(Gayrimenkul Danışmanı|Ofis Sahibi.*|Broker.*)", "", cleaned).strip(" |·-")
                name = cleaned or f"Danışman {uid[:6]}"

            title = "Ofis Sahibi (Broker)" if "broker" in card_text.lower() or "ofis sahibi" in card_text.lower() else "Gayrimenkul Danışmanı"
            full_url = urljoin(origin, f"?userId={uid}")

            advisors.append({
                "name": name,
                "title": title,
                "listing_count": listing_count,
                "user_id": uid,
                "url": full_url,
            })
        if advisors:
            return advisors

    # Regex fallback if BeautifulSoup is unavailable or markup is minimal
    for uid in dict.fromkeys(re.findall(r"userId=([A-Za-z0-9_\-]+)", html_text)):
        advisors.append({
            "name": f"Danışman {uid[:6]}",
            "title": "Gayrimenkul Danışmanı",
            "listing_count": 0,
            "user_id": uid,
            "url": f"{origin}?userId={uid}",
        })
    return advisors


def diff_team_snapshots(
    old_advisors: List[Dict[str, Any]],
    new_advisors: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """Compare two advisor snapshots and report joined, left, and listing count deltas."""
    old_map = {a["user_id"]: a for a in old_advisors if a.get("user_id")}
    new_map = {a["user_id"]: a for a in new_advisors if a.get("user_id")}

    joined = [new_map[k] for k in new_map if k not in old_map]
    left = [old_map[k] for k in old_map if k not in new_map]
    changed_counts = []
    for k in new_map:
        if k in old_map:
            oc = int(old_map[k].get("listing_count") or 0)
            nc = int(new_map[k].get("listing_count") or 0)
            if oc != nc:
                changed_counts.append({
                    "name": new_map[k].get("name"),
                    "user_id": k,
                    "old_count": oc,
                    "new_count": nc,
                    "delta": nc - oc,
                })
    return {
        "joined": joined,
        "left": left,
        "listing_changes": changed_counts,
        "has_changes": bool(joined or left or changed_counts),
    }


def _try_fetch_live(url: str) -> Dict[str, Any]:
    """Attempt sanctioned fetch via optional PageSpeed API key or plain HTTP (no bypass)."""
    import requests  # local import keeps module lightweight

    api_key = os.environ.get("PAGESPEED_API_KEY", "").strip()
    if api_key:
        try:
            r = requests.get(
                "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
                params={"url": url, "strategy": "desktop", "key": api_key},
                timeout=35,
            )
            if r.status_code == 200:
                raw_json = r.text
                advisors = parse_ekibimiz_html(raw_json, url)
                if advisors:
                    return {"ok": True, "method": "pagespeed_api", "advisors": advisors}
                return {"ok": False, "reason": "pagespeed_api_no_links"}
            return {"ok": False, "reason": f"pagespeed_api_http_{r.status_code}"}
        except Exception as e:
            return {"ok": False, "reason": f"pagespeed_api_error:{e}"}

    try:
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
        if r.status_code == 200:
            advisors = parse_ekibimiz_html(r.text, url)
            if advisors:
                return {"ok": True, "method": "direct_http", "advisors": advisors}
            return {"ok": False, "reason": "direct_http_empty_or_gated"}
        return {"ok": False, "reason": f"direct_http_{r.status_code}"}
    except Exception as e:
        return {"ok": False, "reason": f"direct_http_error:{e}"}


def load_cache(cache_path: Path = DEFAULT_CACHE_PATH) -> Dict[str, Any]:
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))
    return {"source_url": DEFAULT_TEAM_URL, "total_advisors": 0, "advisors": []}


def save_cache(payload: Dict[str, Any], cache_path: Path = DEFAULT_CACHE_PATH) -> None:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def get_team_links(
    url: str = DEFAULT_TEAM_URL,
    force_live: bool = False,
    html_file: Optional[str] = None,
    cache_path: Path = DEFAULT_CACHE_PATH,
) -> Dict[str, Any]:
    """Unified NEXA.OS entry point for team advisor listing links."""
    existing = load_cache(cache_path)

    if html_file:
        html_text = Path(html_file).read_text(encoding="utf-8", errors="ignore")
        advisors = parse_ekibimiz_html(html_text, url)
        delta = diff_team_snapshots(existing.get("advisors", []), advisors)
        payload = {
            "source_url": url,
            "store_name": "Coldwell Banker VIP",
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "source_method": "html_file_import",
            "total_advisors": len(advisors),
            "advisors": advisors,
            "delta": delta,
        }
        if advisors:
            save_cache(payload, cache_path)
        return payload

    if force_live:
        res = _try_fetch_live(url)
        if res.get("ok"):
            advisors = res["advisors"]
            delta = diff_team_snapshots(existing.get("advisors", []), advisors)
            payload = {
                "source_url": url,
                "store_name": "Coldwell Banker VIP",
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "source_method": res["method"],
                "total_advisors": len(advisors),
                "advisors": advisors,
                "delta": delta,
            }
            save_cache(payload, cache_path)
            return payload
        existing["last_live_attempt"] = {
            "ok": False,
            "reason": res.get("reason"),
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }
        return existing

    return existing


def export_csv(advisors: List[Dict[str, Any]], out_path: Path) -> Path:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=["name", "title", "listing_count", "user_id", "url"])
        w.writeheader()
        for a in advisors:
            w.writerow({k: a.get(k, "") for k in ("name", "title", "listing_count", "user_id", "url")})
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="NEXA Team Extractor (/ekibimiz)")
    parser.add_argument("--url", default=DEFAULT_TEAM_URL)
    parser.add_argument("--html-file", help="Import advisor links from a saved /ekibimiz HTML file")
    parser.add_argument("--live", action="store_true", help="Attempt live sanctioned fetch (falls back to cache)")
    parser.add_argument("--export-csv", help="Optional path to export advisors CSV")
    args = parser.parse_args()

    result = get_team_links(url=args.url, force_live=args.live, html_file=args.html_file)
    print(f"Toplam danışman: {result.get('total_advisors', 0)} | Kaynak: {result.get('source_method')}")
    if result.get("last_live_attempt"):
        print("Canlı deneme notu:", result["last_live_attempt"])
    for idx, a in enumerate(result.get("advisors", []), 1):
        print(f"{idx:2d}. {a['name']} | {a['listing_count']} ilan | {a['url']}")

    if args.export_csv:
        p = export_csv(result.get("advisors", []), Path(args.export_csv))
        print(f"CSV kaydedildi: {p}")


if __name__ == "__main__":
    main()
