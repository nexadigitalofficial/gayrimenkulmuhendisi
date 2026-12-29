from __future__ import annotations

import re
from typing import Any, Dict, List
from urllib.parse import urljoin

from bs4 import BeautifulSoup


class ProfileParser:
    """Extracts public professional directory records from rendered HTML."""

    _CARD_SELECTORS = [
        ".consultant",
        ".advisor-card",
        ".agent-card",
        ".team-member",
        "[itemtype*='Person']",
        "article.profile",
    ]

    def parse(self, html: str, base_url: str) -> List[Dict[str, Any]]:
        if not html:
            return []
        soup = BeautifulSoup(html, "html.parser")
        cards = []
        for sel in self._CARD_SELECTORS:
            found = soup.select(sel)
            if found:
                cards = found
                break

        records: List[Dict[str, Any]] = []
        for card in cards:
            name_el = card.select_one(".name, .advisor-name, [itemprop='name'], h2, h3, h4")
            full_name = name_el.get_text(" ", strip=True) if name_el else ""
            if not full_name:
                continue

            title_el = card.select_one(".title, .role, [itemprop='jobTitle'], p.subtitle")
            prof_title = title_el.get_text(" ", strip=True) if title_el else ""

            link_el = card.select_one("a[href*='userId='], a[itemprop='url'], a.profile-link, a[href]")
            raw_href = (link_el.get("href") or "").strip() if link_el else ""
            profile_url = ""
            if raw_href and not raw_href.lower().startswith("javascript:"):
                profile_url = urljoin(base_url, raw_href)

            img_el = card.select_one("img[src]")
            profile_image_url = urljoin(base_url, img_el["src"].strip()) if img_el and img_el.get("src") else ""

            # Public business contact info where explicitly published
            phone = ""
            phone_el = card.select_one("[data-phone], a[href^='tel:'], [itemprop='telephone']")
            if phone_el:
                phone = (
                    phone_el.get("data-phone")
                    or (phone_el.get("href") or "").replace("tel:", "")
                    or phone_el.get_text(" ", strip=True)
                ).strip()

            email = ""
            email_el = card.select_one("a[href^='mailto:'], [itemprop='email']")
            if email_el:
                email = ((email_el.get("href") or "").replace("mailto:", "") or email_el.get_text(" ", strip=True)).strip()
            else:
                m_mail = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", card.get_text(" ", strip=True))
                if m_mail:
                    email = m_mail.group(0)

            addr_el = card.select_one("[itemprop='address'], .address, .office-location")
            address = addr_el.get_text(" ", strip=True) if addr_el else ""

            records.append(
                {
                    "full_name": full_name,
                    "professional_title": prof_title,
                    "profile_url": profile_url,
                    "profile_image_url": profile_image_url,
                    "business_phone": phone,
                    "business_email": email,
                    "business_address": address,
                }
            )

        return records
