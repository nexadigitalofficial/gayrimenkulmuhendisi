"""Automated 100-GitHub-Skills Verification Gate (PWA, Sonner, CWV, Healthz, Playbook)."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_100_skills_playbook_covers_all_100_skills():
    text = (ROOT / "SKILLS_100_MASTER_PLAYBOOK.md").read_text(encoding="utf-8")
    for pillar in range(1, 11):
        assert f"## Pillar {pillar} " in text
    assert "100. `continuous-daily-tracker-ci`" in text


def test_pwa_manifest_and_service_worker_valid():
    manifest = json.loads((ROOT / "static/manifest.json").read_text(encoding="utf-8"))
    assert manifest["display"] == "standalone"
    assert manifest["theme_color"] == "#060A13"
    assert len(manifest["icons"]) >= 2

    sw_path = ROOT / "static/sw.js"
    res = subprocess.run(["node", "--check", str(sw_path)], capture_output=True, text=True)
    assert res.returncode == 0, res.stderr

    motion_path = ROOT / "static/js/nexa-craft-motion.js"
    res2 = subprocess.run(["node", "--check", str(motion_path)], capture_output=True, text=True)
    assert res2.returncode == 0, res2.stderr
    motion_src = motion_path.read_text(encoding="utf-8")
    assert "window.nxaToast" in motion_src
    assert "nxaScrollProgress" in motion_src
    assert "__NXA_VITALS__" in motion_src
    assert "serviceWorker" in motion_src


def test_templates_wire_manifest_and_v2_craft():
    for rel in ("templates/site.html", "templates/alici_paneli.html"):
        html = (ROOT / rel).read_text(encoding="utf-8")
        assert '/static/manifest.json' in html
        assert 'nexa-craft-polish.css?v=2' in html
        assert 'nexa-craft-motion.js?v=2' in html


def test_api_healthz_probe():
    import sys
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    import app as nexa_app

    client = nexa_app.app.test_client()
    r = client.get("/api/healthz")
    assert r.status_code == 200
    data = r.get_json()
    assert data["ok"] is True
    assert data["skills_applied"] == 100
    assert data["buyer_db_ok"] is True
    assert data["cb_vip_listings"] >= 1
