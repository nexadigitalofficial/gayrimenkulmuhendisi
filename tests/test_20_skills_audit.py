"""Automated 20-GitHub-Skills Quality Gate (Superpowers TDD + Security + SEO + Craft)."""
from pathlib import Path
import subprocess
import pytest

ROOT = Path(__file__).resolve().parent.parent


def test_design_contract_and_20_skills_matrix_exist():
    design_md = (ROOT / "DESIGN.md").read_text(encoding="utf-8")
    matrix_md = (ROOT / "SKILLS_20_MATRIX.md").read_text(encoding="utf-8")
    assert "cubic-bezier(0.23, 1, 0.32, 1)" in design_md
    assert "tabular-nums" in design_md
    for i in range(1, 21):
        assert f"| {i} |" in matrix_md


def test_craft_polish_and_motion_wired_across_public_templates():
    for rel in ("templates/site.html", "templates/alici_paneli.html", "templates/projeler.html"):
        html = (ROOT / rel).read_text(encoding="utf-8")
        assert "nexa-craft-polish.css" in html, f"Missing craft CSS in {rel}"
        assert "nexa-craft-motion.js" in html, f"Missing craft JS in {rel}"


def test_public_site_has_zero_internal_nexaos_or_ofis_tara_leakage():
    site_html = (ROOT / "templates/site.html").read_text(encoding="utf-8")
    assert "nexaDiagnosticsModal" not in site_html
    assert "openNexaOfficeScanner" not in site_html
    assert "nexa-office-scanner.js" not in site_html
    assert 'id="alici-paneli-section"' in site_html


def test_alici_paneli_has_whatsapp_og_and_json_ld_schema():
    html = (ROOT / "templates/alici_paneli.html").read_text(encoding="utf-8")
    assert 'property="og:title"' in html
    assert 'property="og:image"' in html
    assert 'application/ld+json' in html
    assert '"RealEstateAgent"' in html


def test_craft_motion_js_syntax_and_a11y_rules():
    js_path = ROOT / "static/js/nexa-craft-motion.js"
    res = subprocess.run(["node", "--check", str(js_path)], capture_output=True, text=True)
    assert res.returncode == 0, res.stderr
    js = js_path.read_text(encoding="utf-8")
    assert "nxa-skip-link" in js
    assert "noopener noreferrer" in js
    assert 'loading", "lazy"' in js or "loading', 'lazy'" in js


def test_flask_security_and_cache_headers():
    import sys
    if str(ROOT) not in sys.path:
        sys.path.insert(0, str(ROOT))
    import app as nexa_app

    client = nexa_app.app.test_client()
    r = client.get("/alici-paneli")
    assert r.status_code == 200
    assert r.headers.get("X-Content-Type-Options") == "nosniff"
    assert r.headers.get("X-Frame-Options") == "SAMEORIGIN"
    assert r.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "geolocation" in (r.headers.get("Permissions-Policy") or "")

    r_static = client.get("/static/css/nexa-craft-polish.css?v=1")
    assert r_static.status_code == 200
    assert "immutable" in (r_static.headers.get("Cache-Control") or "")
