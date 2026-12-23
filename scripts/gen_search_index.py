#!/usr/bin/env python3
"""Generate an offline, CORS-free JS search index (assets/search-index.js).

Uses a plain script assigning `window.__XLLM_SEARCH_INDEX__` so Cmd+K / Ctrl+K
full-text search works both on GitHub Pages (https://) and offline (file://).

Usage:
    python3 scripts/gen_search_index.py
"""
from __future__ import annotations

import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX_HTML = ROOT / "index.html"
OUT_JS = ROOT / "assets" / "search-index.js"


class SectionExtractor(HTMLParser):
    """Extract h2/h3 headings and clean prose snippets from a published HTML page."""

    def __init__(self) -> None:
        super().__init__()
        self.skip_depth = 0
        self.in_main = False
        self.in_heading = False
        self.in_title = False
        self.in_nav = False
        self.cur_tag = ""
        self.cur_id = ""
        self.section_id = ""
        self.page_title = ""
        self.sections: list[dict[str, str]] = []
        self._buf_heading: list[str] = []
        self._buf_body: list[str] = []
        self._has_started_section = False

    def _flush(self) -> None:
        if not self._has_started_section:
            return
        heading = re.sub(r"\s+", " ", "".join(self._buf_heading)).strip()
        body = re.sub(r"\s+", " ", "".join(self._buf_body)).strip()
        if heading or body:
            self.sections.append({
                "id": self.cur_id or self.section_id,
                "h": heading,
                "t": body[:340],
            })
        self._buf_heading = []
        self._buf_body = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        if tag in ("script", "style", "svg", "noscript", "dialog"):
            self.skip_depth += 1
            return
        if tag == "nav":
            self.in_nav = True
        if tag == "title":
            self.in_title = True
        if tag == "main":
            self.in_main = True
        if tag == "section" and ad.get("id"):
            self.section_id = ad["id"]
        if self.skip_depth > 0 or self.in_nav:
            return
        if tag in ("h2", "h3"):
            self._flush()
            self._has_started_section = True
            self.in_heading = True
            self.cur_tag = tag
            self.cur_id = ad.get("id") or (self.section_id if tag == "h2" else "")
            self._buf_heading = []
            self._buf_body = []

    def handle_endtag(self, tag: str) -> None:
        if tag in ("script", "style", "svg", "noscript", "dialog") and self.skip_depth > 0:
            self.skip_depth -= 1
            return
        if tag == "nav":
            self.in_nav = False
        if tag == "title":
            self.in_title = False
        if tag == "main":
            self.in_main = False
        if tag in ("h2", "h3") and self.in_heading:
            self.in_heading = False

    def handle_data(self, data: str) -> None:
        if self.skip_depth > 0 or self.in_nav:
            return
        if self.in_title:
            self.page_title += data
            return
        if self.in_heading:
            self._buf_heading.append(data)
        elif self._has_started_section:
            if len("".join(self._buf_body)) < 420:
                self._buf_body.append(data)

    def finish(self) -> list[dict[str, str]]:
        self._flush()
        return self.sections


def parse_home_cards() -> list[dict[str, str]]:
    text = INDEX_HTML.read_text(encoding="utf-8")
    items: list[dict[str, str]] = []
    # Find each home-group and its cards
    for gm in re.finditer(r'<div class="home-group" data-group="([^"]+)">(.*?)</div>\s*(?=<!--|<div class="empty-search")', text, re.S):
        group = gm.group(1)
        block = gm.group(2)
        for cm in re.finditer(
            r'<a class="card" href="([^"]+)">\s*'
            r'<div class="card-title">(.*?)</div>\s*'
            r'<p class="card-desc">(.*?)</p>\s*'
            r'<div class="card-meta">(.*?)</div>\s*</a>',
            block,
            re.S,
        ):
            href = cm.group(1).strip()
            title = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", cm.group(2))).strip()
            desc = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", cm.group(3))).strip()
            tags = [
                re.sub(r"\s+", " ", t).strip()
                for t in re.findall(r'<span class="badge[^"]*">([^<]+)</span>', cm.group(4))
            ]
            items.append({
                "href": href,
                "group": group,
                "title": title,
                "desc": desc,
                "tags": " ".join(tags),
            })
    return items


def main() -> None:
    cards = parse_home_cards()
    records: list[dict[str, object]] = []
    for card in cards:
        rel_href = card["href"]
        target = ROOT / rel_href
        if target.is_dir():
            target = target / "index.html"
        if not target.exists():
            raise SystemExit(f"Missing target for card: {rel_href}")

        ext = SectionExtractor()
        ext.feed(target.read_text(encoding="utf-8"))
        sections = ext.finish()
        # Keep top sections concise (skip noisy duplicate walkthrough subsections > 20)
        clean_secs = []
        for s in sections:
            if not s["h"] or s["h"] in ("图解索引", "源码与验证快照", "参数配置"):
                continue
            clean_secs.append(s)
        records.append({
            "u": rel_href,
            "g": card["group"],
            "p": card["title"],
            "d": card["desc"],
            "k": card["tags"],
            "s": clean_secs[:24],
        })

    payload = json.dumps(records, ensure_ascii=False, separators=(",", ":"))
    OUT_JS.write_text(
        "/* Auto-generated by scripts/gen_search_index.py — do not edit by hand */\n"
        f"window.__XLLM_SEARCH_INDEX__ = {payload};\n",
        encoding="utf-8",
    )
    total_secs = sum(len(r["s"]) for r in records)
    print(f"Generated {OUT_JS} ({len(records)} pages, {total_secs} sections, {OUT_JS.stat().st_size/1024:.1f} KB).")


if __name__ == "__main__":
    main()
