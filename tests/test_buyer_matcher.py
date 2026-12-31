#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Comprehensive unit & integration tests for nexa_buyer_matcher.py.
"""
from __future__ import annotations

import io
import json
import sqlite3
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import nexa_buyer_matcher as nbm


# =============================================================================
# FIXTURES
# =============================================================================

@pytest.fixture
def tmp_db(tmp_path: Path) -> Path:
    db_file = tmp_path / "test_nexa_crm.db"
    nbm.init_buyer_db(db_file)
    return db_file


@pytest.fixture
def sample_listings():
    return [
        {
            "id": "cb-101",
            "title": "ÇANKAYA BEYTEPE'DE LÜKS 4+1 SATILIK DAİRE",
            "price_tl": 14_500_000,
            "location": "ÇANKAYA, BEYTEPE",
            "district": "Çankaya",
            "rooms": "4+1",
            "sqm": 185,
            "transaction_type": "satilik",
            "property_type": "Daire",
            "url": "https://www.cb.com.tr/ankara-cankaya-beytepe-satilik/daire/101",
            "image_url": "https://media.cb.com.tr/101.jpg",
            "advisor": "Yiğit Narin",
            "source": "cached_cb_vip",
        },
        {
            "id": "cb-102",
            "title": "GÖLBAŞI İNCEK'TE MÜSTAKİL HAVUZLU VİLLA",
            "price_tl": 32_000_000,
            "location": "GÖLBAŞI, İNCEK",
            "district": "Gölbaşı",
            "rooms": "5+2",
            "sqm": 340,
            "transaction_type": "satilik",
            "property_type": "Villa",
            "url": "https://www.cb.com.tr/ankara-golbasi-incek-satilik/villa/102",
            "image_url": "https://media.cb.com.tr/102.jpg",
            "advisor": "Coldwell Banker VIP",
            "source": "cached_cb_vip",
        },
        {
            "id": "cb-103",
            "title": "MUSTAFA KEMAL MAH. EŞYALI KİRALIK OFİS",
            "price_tl": 55_000,
            "location": "ÇANKAYA, MUSTAFA KEMAL",
            "district": "Çankaya",
            "rooms": "2+1",
            "sqm": 95,
            "transaction_type": "kiralik",
            "property_type": "Ofis",
            "url": "https://www.cb.com.tr/ankara-cankaya-mustafa-kemal-kiralik/ofis/103",
            "image_url": "",
            "advisor": "Coldwell Banker VIP",
            "source": "cached_cb_vip",
        },
    ]


# =============================================================================
# 1. DATABASE INITIALIZATION & SCHEMA
# =============================================================================

def test_init_buyer_db_creates_schema_and_defaults(tmp_db: Path):
    conn = sqlite3.connect(str(tmp_db))
    tables = {
        r[0]
        for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    }
    assert "buyer_requests" in tables
    assert "buyer_match_notifications" in tables
    assert "buyer_portal_settings" in tables

    cols = {
        r[1] for r in conn.execute("PRAGMA table_info(buyer_requests)").fetchall()
    }
    expected_cols = {
        "id",
        "tracking_code",
        "full_name",
        "phone",
        "whatsapp_phone",
        "email",
        "preferred_contact",
        "transaction_type",
        "property_types_json",
        "locations_json",
        "custom_location",
        "min_price",
        "max_price",
        "rooms_json",
        "min_sqm",
        "max_sqm",
        "building_age",
        "features_json",
        "urgency",
        "notes",
        "source",
        "advisor_ref",
        "status",
        "created_at",
        "updated_at",
    }
    assert expected_cols.issubset(cols)

    row = conn.execute(
        "SELECT value FROM buyer_portal_settings WHERE key='min_match_score'"
    ).fetchone()
    assert row is not None and row[0] == "55"
    conn.close()


# =============================================================================
# 2. TURKISH NORMALIZATION & PARSING HELPERS
# =============================================================================

def test_turkish_normalization():
    assert nbm.normalize_turkish("ÇANKAYA / YAŞAMKENT") == "cankaya / yasamkent"
    assert nbm.normalize_turkish("GÖLBAŞI İNCEK ÜMİTKÖY") == "golbasi incek umitkoy"
    assert nbm.normalize_turkish("Iğdır Şırnak Ödemiş") == "igdir sirnak odemis"
    assert nbm.normalize_turkish("SİNCAN KİRALIK DAİRE") == "sincan kiralik daire"


def test_parsers_and_whatsapp_formatting():
    assert nbm.parse_price_tl("₺7.450.000") == 7_450_000
    assert nbm.parse_price_tl("₺51.000 / ay") == 51_000
    assert nbm.parse_price_tl("4.500.000 - 6.000.000 TL") == 4_500_000
    assert nbm.parse_price_tl("5.5 Milyon TL") == 5_500_000

    assert nbm.parse_sqm("150 m2(brüt)") == 150
    assert nbm.parse_sqm("115 m² Brüt / 105 m² Net") == 115

    assert nbm.extract_rooms_from_text("SİNCAN'DA 4+1 SATILIK DAİRE") == "4+1"
    assert nbm.format_whatsapp_number("0532 123 45 67") == "905321234567"
    assert nbm.format_whatsapp_number("532-123-4567") == "905321234567"
    assert nbm.format_whatsapp_number("+90 (532) 123 45 67") == "905321234567"
    assert nbm.format_price_tl(14_500_000) == "14.500.000 ₺"


# =============================================================================
# 3. WEIGHTED SCORING ENGINE
# =============================================================================

def test_score_perfect_match_returns_100(sample_listings):
    buyer = {
        "transaction_type": "satilik",
        "property_types": ["Daire"],
        "locations": ["Beytepe", "Çankaya"],
        "min_price": 12_000_000,
        "max_price": 16_000_000,
        "rooms": ["4+1"],
        "min_sqm": 160,
        "max_sqm": 210,
    }
    res = nbm.score_listing_for_buyer(buyer, sample_listings[0])
    assert res["score"] == 100
    assert res["grade"] == "Mükemmel"
    assert len(res["reasons"]) >= 4


def test_score_turkish_case_insensitive_custom_location(sample_listings):
    buyer = {
        "transaction_type": "satilik",
        "property_types": ["Villa"],
        "locations": [],
        "custom_location": "gölbaşı incek",
        "min_price": 28_000_000,
        "max_price": 35_000_000,
        "rooms": ["5+2"],
        "min_sqm": 300,
        "max_sqm": 400,
    }
    res = nbm.score_listing_for_buyer(buyer, sample_listings[1])
    assert res["score"] == 100
    assert any("lokasyon" in r.lower() for r in res["reasons"])


def test_score_budget_flexibility_and_missing_price(sample_listings):
    # Price 14.5M vs max_price 13.0M -> +11.5% over max -> within +15% flexibility (18-28 pts)
    buyer_flex = {
        "transaction_type": "satilik",
        "property_types": ["Daire"],
        "locations": ["Beytepe"],
        "min_price": 10_000_000,
        "max_price": 13_000_000,
        "rooms": ["4+1"],
        "min_sqm": 170,
        "max_sqm": 200,
    }
    res_flex = nbm.score_listing_for_buyer(buyer_flex, sample_listings[0])
    # 65 non-budget + (18..28) budget => 83..93
    assert 83 <= res_flex["score"] <= 93

    # Way out of range (max_price 5M vs 14.5M) -> 0 budget pts
    buyer_far = dict(buyer_flex, min_price=3_000_000, max_price=5_000_000)
    res_far = nbm.score_listing_for_buyer(buyer_far, sample_listings[0])
    assert res_far["score"] == 65

    # Listing with no price -> neutral 15 pts
    no_price_listing = dict(sample_listings[0], price_tl=None)
    res_no_price = nbm.score_listing_for_buyer(buyer_flex, no_price_listing)
    assert res_no_price["score"] == 80  # 65 + 15


def test_score_empty_stub_listing_gets_zero():
    buyer = {"transaction_type": "satilik", "locations": ["Çankaya"], "max_price": 10_000_000}
    stub = {
        "id": "stub-1",
        "title": "Coldwell Banker VIP İlan #1",
        "price_tl": None,
        "location": "",
        "district": "",
        "rooms": "",
        "sqm": None,
        "transaction_type": "",
        "property_type": "",
        "url": "https://www.sahibinden.com/ilan/1/detay",
    }
    res = nbm.score_listing_for_buyer(buyer, stub)
    assert res["score"] == 0
    assert res["grade"] == "Düşük"


# =============================================================================
# 4. CB VIP LISTING AGGREGATOR & DEDUPLICATION
# =============================================================================

def test_load_cb_vip_listings_deduplicates_across_sources(tmp_path: Path):
    cached = tmp_path / "cached.json"
    cached.write_text(
        json.dumps(
            [
                {
                    "id": "dup-1",
                    "title": "Çankaya Satılık 3+1 Daire",
                    "price": "₺8.500.000",
                    "loc": "ÇANKAYA, AYRANCI",
                    "link": "https://www.cb.com.tr/ilan/1",
                    "rooms": "3+1",
                    "area": "140 m2(brüt)",
                    "transaction_type": "Satılık",
                    "property_type": "Daire",
                }
            ],
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    snaps_dir = tmp_path / "snaps"
    snaps_dir.mkdir()
    (snaps_dir / "latest.json").write_text(
        json.dumps(
            {
                "listings_by_id": {
                    "dup-1": {
                        "id": "dup-1",
                        "title": "Duplicate by ID",
                        "price_tl": 8_500_000,
                        "url": "https://www.cb.com.tr/ilan/1",
                    },
                    "snap-2": {
                        "id": "snap-2",
                        "title": "Beytepe 4+1 Satılık Daire",
                        "price_tl": 19_000_000,
                        "url": "https://sahibinden.com/ilan/2/detay",
                        "location": "Çankaya, Beytepe",
                    },
                }
            },
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    loaded = nbm.load_cb_vip_listings(
        cached_json_path=cached,
        snapshots_dir=snaps_dir,
        nexa_db_path=tmp_path / "nonexistent.db",
        vip_tracker_snapshot_path=tmp_path / "nonexistent_vip.json",
    )
    assert len(loaded) == 2
    ids = {x["id"] for x in loaded}
    assert ids == {"dup-1", "snap-2"}


def test_load_cb_vip_listings_from_real_repo_files():
    listings = nbm.load_cb_vip_listings()
    assert isinstance(listings, list)
    assert len(listings) >= 10
    first = listings[0]
    for key in ("id", "title", "price_tl", "location", "district", "rooms", "sqm", "transaction_type", "property_type", "url", "source"):
        assert key in first


# =============================================================================
# 5. CRUD LIFECYCLE & TELEGRAM CONFIG
# =============================================================================

def test_crud_buyer_requests(tmp_db: Path, sample_listings):
    res = nbm.create_buyer_request(
        {
            "full_name": "Ahmet Yılmaz",
            "phone": "0532 555 11 22",
            "transaction_type": "satilik",
            "property_types": ["Daire"],
            "locations": ["Beytepe"],
            "min_price": 12_000_000,
            "max_price": 16_000_000,
            "rooms": ["4+1"],
            "min_sqm": 160,
            "max_sqm": 220,
            "source": "whatsapp",
        },
        notify_telegram=False,
        db_path=tmp_db,
        listings=sample_listings,
    )
    assert res["ok"] is True
    assert res["tracking_code"].startswith("NXA-ALC-")
    assert res["buyer"]["status"] == "Eşleşti"
    assert len(res["matches"]) >= 1
    assert res["matches"][0]["listing"]["id"] == "cb-101"

    buyer_id = res["buyer"]["id"]
    listed = nbm.list_buyer_requests(include_matches=True, db_path=tmp_db, listings=sample_listings)
    assert len(listed) == 1
    assert listed[0]["id"] == buyer_id
    assert listed[0]["match_count"] >= 1

    upd = nbm.update_buyer_request(
        buyer_id,
        {"status": "Sunum Yapıldı", "notes": "Cumartesi 14:00 yer gösterimi"},
        db_path=tmp_db,
    )
    assert upd["ok"] is True
    assert upd["buyer"]["status"] == "Sunum Yapıldı"
    assert "Cumartesi" in upd["buyer"]["notes"]

    dele = nbm.delete_buyer_request(buyer_id, db_path=tmp_db)
    assert dele["ok"] is True
    assert nbm.list_buyer_requests(include_matches=False, db_path=tmp_db) == []


def test_telegram_config_save_and_mask(tmp_db: Path, monkeypatch):
    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    monkeypatch.delenv("TELEGRAM_CHAT_ID", raising=False)

    cfg0 = nbm.get_telegram_config(db_path=tmp_db)
    assert cfg0["configured"] is False
    assert cfg0["min_match_score"] == 55

    saved = nbm.save_telegram_config(
        bot_token="123456789:ABCDEF1234567890xyz",
        chat_id="-10099887766",
        min_match_score=65,
        db_path=tmp_db,
    )
    assert saved["ok"] is True
    cfg1 = saved["config"]
    assert cfg1["configured"] is True
    assert cfg1["chat_id"] == "-10099887766"
    assert cfg1["min_match_score"] == 65
    assert cfg1["bot_token_masked"].startswith("123456...")
    assert cfg1["bot_token_masked"].endswith("0xyz")


# =============================================================================
# 6. SWEEP DEDUPLICATION & MOCKED TELEGRAM DISPATCH
# =============================================================================

def test_match_sweep_deduplicates_telegram_notifications(tmp_db: Path, sample_listings):
    nbm.save_telegram_config(
        bot_token="999999:TESTTOKEN123456",
        chat_id="5551234",
        min_match_score=60,
        db_path=tmp_db,
    )

    # Create buyer with empty listing pool first so no initial notifications are recorded
    created = nbm.create_buyer_request(
        {
            "full_name": "Mehmet Kaya",
            "whatsapp_phone": "0533 444 55 66",
            "transaction_type": "satilik",
            "property_types": ["Daire"],
            "locations": ["Beytepe"],
            "min_price": 12_000_000,
            "max_price": 16_000_000,
            "rooms": ["4+1"],
            "min_sqm": 160,
            "max_sqm": 220,
        },
        notify_telegram=False,
        db_path=tmp_db,
        listings=[],
    )
    assert created["ok"] is True
    assert created["buyer"]["status"] == "Yeni"

    # Also create a closed buyer who must be ignored by sweep
    closed = nbm.create_buyer_request(
        {
            "full_name": "Kapalı Alıcı",
            "transaction_type": "satilik",
            "locations": ["Beytepe"],
            "max_price": 20_000_000,
        },
        notify_telegram=False,
        db_path=tmp_db,
        listings=[],
    )
    nbm.update_buyer_request(closed["buyer"]["id"], {"status": "Kapatıldı"}, db_path=tmp_db)

    with patch.object(
        nbm, "send_telegram_message", return_value={"ok": True, "detail": "sent"}
    ) as mock_send:
        sweep1 = nbm.run_cb_vip_match_sweep(
            min_score=60,
            notify_telegram=True,
            db_path=tmp_db,
            listings=sample_listings,
        )
        assert sweep1["ok"] is True
        assert sweep1["buyers_checked"] == 1
        assert sweep1["new_matches_count"] >= 1
        assert sweep1["alerts_sent"] == 1
        assert mock_send.call_count == 1

        # Second sweep with identical listings -> ZERO duplicate alerts!
        sweep2 = nbm.run_cb_vip_match_sweep(
            min_score=60,
            notify_telegram=True,
            db_path=tmp_db,
            listings=sample_listings,
        )
        assert sweep2["new_matches_count"] == 0
        assert sweep2["alerts_sent"] == 0
        assert mock_send.call_count == 1

        # Add a brand-new matching listing -> triggers exactly 1 new alert!
        extended_listings = list(sample_listings) + [
            {
                "id": "cb-999",
                "title": "BEYTEPE PANORAMA 4+1 SATILIK DAİRE",
                "price_tl": 15_200_000,
                "location": "ÇANKAYA, BEYTEPE",
                "district": "Çankaya",
                "rooms": "4+1",
                "sqm": 195,
                "transaction_type": "satilik",
                "property_type": "Daire",
                "url": "https://www.cb.com.tr/ankara-cankaya-beytepe-satilik/daire/999",
                "source": "office_snapshot",
            }
        ]
        sweep3 = nbm.run_cb_vip_match_sweep(
            min_score=60,
            notify_telegram=True,
            db_path=tmp_db,
            listings=extended_listings,
        )
        assert sweep3["new_matches_count"] == 1
        assert sweep3["alerts_sent"] == 1
        assert mock_send.call_count == 2


def test_telegram_html_formatting_and_mock_http_dispatch(tmp_db: Path, sample_listings):
    buyer = {
        "full_name": "Selin & Demir <VIP>",
        "tracking_code": "NXA-ALC-4821",
        "whatsapp_phone": "0532 999 88 77",
        "transaction_type": "satilik",
        "property_types": ["Daire"],
        "locations": ["Beytepe"],
        "min_price": 12_000_000,
        "max_price": 16_000_000,
        "rooms": ["4+1"],
        "min_sqm": 160,
        "max_sqm": 220,
    }
    matches = [nbm.score_listing_for_buyer(buyer, sample_listings[0])]

    html_new = nbm.format_new_buyer_telegram_html(buyer, matches)
    assert "NXA-ALC-4821" in html_new
    assert "https://wa.me/905329998877" in html_new
    assert "Selin &amp; Demir &lt;VIP&gt;" in html_new
    assert "https://www.cb.com.tr/ankara-cankaya-beytepe-satilik/daire/101" in html_new
    assert "%100" in html_new

    html_match = nbm.format_new_match_telegram_html(buyer, matches)
    assert "YENİ CB VIP PORTFÖY EŞLEŞMESİ" in html_match
    assert "https://wa.me/905329998877" in html_match

    # Unconfigured returns ok=False gracefully
    res_unconf = nbm.send_telegram_message("test", db_path=tmp_db)
    assert res_unconf["ok"] is False

    # Configured with mocked urllib opener
    nbm.save_telegram_config(bot_token="111:MOCKTOKEN", chat_id="222333", db_path=tmp_db)
    fake_resp = MagicMock()
    fake_resp.__enter__.return_value = fake_resp
    fake_resp.read.return_value = json.dumps({"ok": True, "result": {"message_id": 42}}).encode("utf-8")

    fake_opener = MagicMock()
    fake_opener.open.return_value = fake_resp

    with patch("urllib.request.build_opener", return_value=fake_opener):
        res_ok = nbm.send_telegram_message(html_new, db_path=tmp_db)
        assert res_ok["ok"] is True
        assert fake_opener.open.called
        req_sent = fake_opener.open.call_args[0][0]
        assert "https://api.telegram.org/bot111:MOCKTOKEN/sendMessage" == req_sent.full_url
        body = json.loads(req_sent.data.decode("utf-8"))
        assert body["chat_id"] == "222333"
        assert body["parse_mode"] == "HTML"
        assert body["disable_web_page_preview"] is True
