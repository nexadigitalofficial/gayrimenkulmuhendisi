"""Unit & integration tests for NEXA RADAR — Bölge Uzmanı."""
from pathlib import Path
from unittest.mock import patch
import nexa_radar_engine as radar


def test_zone_crud_and_url_builder(tmp_path):
    db = tmp_path / "radar_test.db"
    radar.init_radar_db(db)

    url = radar.build_sahibinden_zone_url(
        city="Ankara", district="Çankaya", neighborhood="Bahçelievler",
        category="satilik-daire", min_price=5000000, max_price=15000000, min_sqm=120
    )
    assert "ankara-cankaya-bahcelievler" in url
    assert "price_min=5000000" in url
    assert "a24_min=120" in url

    created = radar.create_zone({"preset_key": "cankaya-beytepe"}, db_path=db)
    assert created["ok"] is True
    zid = created["zone"]["id"]
    assert "Beytepe" in created["zone"]["name"]

    zones = radar.list_zones(db_path=db)
    assert len(zones) == 1

    updated = radar.update_zone(zid, {"is_active": False}, db_path=db)
    assert updated["zone"]["is_active"] == 0

    deleted = radar.delete_zone(zid, db_path=db)
    assert deleted["ok"] is True
    assert radar.list_zones(db_path=db) == []


def test_four_way_delta_engine_and_telegram_alert(tmp_path):
    db = tmp_path / "radar_delta.db"
    zid = radar.create_zone({"preset_key": "cankaya-bahcelievler"}, db_path=db)["zone"]["id"]

    # Day 1: Baseline (3 listings) -> should NOT spam 'new' alerts
    day1 = [
        {"listing_id": "10000001", "title": "Bahçelievler 3+1 Daire", "price_tl": 10000000, "sqm": 130, "rooms": "3+1"},
        {"listing_id": "10000002", "title": "Bahçelievler 4+1 Dubleks", "price_tl": 15000000, "sqm": 175, "rooms": "4+1"},
        {"listing_id": "10000003", "title": "Bahçelievler 2+1 Yatırımlık", "price_tl": 6000000, "sqm": 95, "rooms": "2+1"},
    ]
    with patch.object(radar, "_send_telegram", return_value={"ok": True, "detail": "sent"}) as mock_tg:
        r1 = radar.ingest_zone_listings(zid, day1, notify_telegram=True, db_path=db)
        assert r1["baseline"] is True
        assert r1["active_count"] == 3
        assert r1["events_count"] == 0
        mock_tg.assert_not_called()

    # Day 2: 10000001 price drop (-1M / -10%), 10000002 price rise (+1.5M / +10%),
    #        10000003 removed, 10000004 new!
    day2 = [
        {"listing_id": "10000001", "title": "Bahçelievler 3+1 Daire", "price_tl": 9000000, "sqm": 130, "rooms": "3+1"},
        {"listing_id": "10000002", "title": "Bahçelievler 4+1 Dubleks", "price_tl": 16500000, "sqm": 175, "rooms": "4+1"},
        {"listing_id": "10000004", "title": "Bahçelievler 3+1 Yeni Bina", "price_tl": 12000000, "sqm": 140, "rooms": "3+1"},
    ]
    with patch.object(radar, "_send_telegram", return_value={"ok": True, "detail": "sent"}) as mock_tg:
        r2 = radar.ingest_zone_listings(zid, day2, notify_telegram=True, db_path=db)
        assert r2["baseline"] is False
        assert r2["events_count"] == 4
        types = {e["event_type"] for e in r2["events"]}
        assert types == {"price_drop", "price_rise", "removed", "new"}
        drop_ev = next(e for e in r2["events"] if e["event_type"] == "price_drop")
        assert drop_ev["price_diff_tl"] == -1000000
        assert drop_ev["price_diff_pct"] == -10.0
        mock_tg.assert_called_once()
        sent_html = mock_tg.call_args[0][0]
        assert "FİYATI DÜŞEN FIRSATLAR" in sent_html
        assert "YENİ GİREN İLANLAR" in sent_html
        assert "YAYINDAN KALKAN" in sent_html

    # Day 3: Empty fetch safety guard -> MUST NOT mark active listings as removed!
    with patch.object(radar, "_send_telegram", return_value={"ok": True, "detail": "sent"}) as mock_tg:
        r3 = radar.ingest_zone_listings(zid, [], notify_telegram=True, db_path=db)
        assert r3["events"] == []
        assert r3["active_count"] == 3
        mock_tg.assert_not_called()

    # Check events persisted in DB
    stored_events = radar.list_events(zone_id=zid, db_path=db)
    assert len(stored_events) == 4
