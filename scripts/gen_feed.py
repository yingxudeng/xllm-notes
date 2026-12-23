#!/usr/bin/env python3
"""Generate Atom feed (feed.xml) from index.html cards.

Usage:
    python3 scripts/gen_feed.py
"""

from __future__ import annotations

import html
import re
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape

SITE_URL = "https://yingxudeng.github.io/xllm-notes"
ROOT = Path(__file__).resolve().parents[1]


def parse_cards(index_html: str) -> list[dict[str, str]]:
    cards: list[dict[str, str]] = []
    pattern = re.compile(
        r'<a\s+class="card"\s+href="([^"]+)"[^>]*>(.*?)</a>',
        re.S,
    )
    for m in pattern.finditer(index_html):
        href, inner = m.group(1), m.group(2)
        title_m = re.search(r'<div\s+class="card-title">(.*?)</div>', inner, re.S)
        desc_m = re.search(r'<p\s+class="card-desc">(.*?)</p>', inner, re.S)
        date_m = re.search(r'<span\s+class="badge\s+date">([^<]+)</span>', inner)
        if not title_m or not date_m:
            continue
        title = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", title_m.group(1))).strip())
        desc = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", desc_m.group(1))).strip()) if desc_m else ""
        date_str = date_m.group(1).strip()
        cards.append({"href": href, "title": title, "desc": desc, "date": date_str})
    cards.sort(key=lambda c: (c["date"], c["href"]), reverse=True)
    return cards


def build_atom(cards: list[dict[str, str]]) -> str:
    updated = (cards[0]["date"] + "T00:00:00Z") if cards else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<feed xmlns="http://www.w3.org/2005/Atom">',
        "  <title>xLLM Notes</title>",
        "  <subtitle>围绕 xLLM 推理框架的特性设计报告、PR 评审与底层算子/运行时沉淀</subtitle>",
        f'  <link href="{SITE_URL}/feed.xml" rel="self" type="application/atom+xml"/>',
        f'  <link href="{SITE_URL}/" rel="alternate" type="text/html"/>',
        f"  <id>{SITE_URL}/</id>",
        f"  <updated>{updated}</updated>",
        "  <author><name>Yingxu Deng</name></author>",
    ]
    for c in cards:
        url = f"{SITE_URL}/{c['href'].lstrip('./')}"
        lines.extend([
            "  <entry>",
            f"    <title>{escape(c['title'])}</title>",
            f'    <link href="{escape(url)}" rel="alternate" type="text/html"/>',
            f"    <id>{escape(url)}</id>",
            f"    <updated>{c['date']}T00:00:00Z</updated>",
            f"    <summary>{escape(c['desc'])}</summary>",
            "  </entry>",
        ])
    lines.append("</feed>")
    return "\n".join(lines) + "\n"


def build_sitemap(cards: list[dict[str, str]]) -> str:
    latest = cards[0]["date"] if cards else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    lines = [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        "  <url>",
        f"    <loc>{SITE_URL}/</loc>",
        f"    <lastmod>{latest}</lastmod>",
        "    <priority>1.0</priority>",
        "  </url>",
    ]
    for c in cards:
        url = f"{SITE_URL}/{c['href'].lstrip('./')}"
        lines.extend([
            "  <url>",
            f"    <loc>{escape(url)}</loc>",
            f"    <lastmod>{c['date']}</lastmod>",
            "  </url>",
        ])
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


def main() -> None:
    index_path = ROOT / "index.html"
    feed_path = ROOT / "feed.xml"
    sitemap_path = ROOT / "sitemap.xml"
    cards = parse_cards(index_path.read_text(encoding="utf-8"))
    feed_path.write_text(build_atom(cards), encoding="utf-8")
    sitemap_path.write_text(build_sitemap(cards), encoding="utf-8")
    print(f"Generated {feed_path} and {sitemap_path} with {len(cards)} entries.")


if __name__ == "__main__":
    main()
