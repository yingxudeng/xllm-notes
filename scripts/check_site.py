#!/usr/bin/env python3
"""Automated quality, privacy, link, JS, and RSS audit for xLLM Notes.

Run locally before committing, or automatically via .github/workflows/ci.yml:
    python3 scripts/check_site.py
"""
from __future__ import annotations

import base64
import re
import shutil
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Sensitive / internal / dead-phrase guardrails across the whole public repo
FORBIDDEN_PATTERNS = [
    "jd.com",
    "dengyingxu",
    "dyx-",
    "/export/home/",
    "093ba04e94cc",
    "xllm_ai_xllm",
    "github.com/xLLM-AI/xllm/pull",
    "OxygenLLM",
    "dongdong",
    "JDOS",
    "jagile",
    "行云",
    "九数",
    "9n_",
    "11.87.",
    "不发布或推送",
    "保留在 knowledge",
    "你可以这样向",
    "你提 PR 前",
    "刚才验证",
    "cdn.jsdelivr.net",
    "unpkg.com",
    "cdnjs.cloudflare.com",
]

VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}


class HtmlAuditor(HTMLParser):
    def __init__(self, fpath: Path) -> None:
        super().__init__()
        self.fpath = fpath
        self.ids: set[str] = set()
        self.stack: list[str] = []
        self.links: list[str] = []
        self.js_blocks: list[str] = []
        self.has_favicon = False
        self.has_og_title = False
        self.in_script = False
        self.script_is_js = False
        self.cur_js: list[str] = []
        self.skip_depth = 0
        self.bare_backticks: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        if "id" in ad and ad["id"]:
            self.ids.add(ad["id"])
        if tag == "link" and ad.get("rel") == "icon":
            self.has_favicon = True
        if tag == "meta" and ad.get("property") == "og:title":
            self.has_og_title = True
        if tag in ("a", "link", "script", "img"):
            ref = ad.get("href") or ad.get("src") or ""
            if ref and not ref.startswith(("http://", "https://", "data:", "mailto:", "javascript:")):
                self.links.append(ref)
        if tag in ("script", "style", "pre", "code", "svg"):
            self.skip_depth += 1
        if tag == "script":
            self.in_script = True
            t = ad.get("type", "").strip().lower()
            self.script_is_js = (t in ("", "text/javascript", "module")) and ("src" not in ad)
            self.cur_js = []
        if tag not in VOID_TAGS:
            self.stack.append(tag)

    def handle_endtag(self, tag: str) -> None:
        if tag == "script":
            if self.script_is_js:
                code = "".join(self.cur_js).strip()
                if code:
                    self.js_blocks.append(code)
            self.in_script = False
            self.script_is_js = False
        if tag in ("script", "style", "pre", "code", "svg") and self.skip_depth > 0:
            self.skip_depth -= 1
        if tag in VOID_TAGS:
            return
        if self.stack and self.stack[-1] == tag:
            self.stack.pop()

    def handle_data(self, data: str) -> None:
        if self.in_script and self.script_is_js:
            self.cur_js.append(data)
        elif self.skip_depth == 0 and "`" in data:
            self.bare_backticks.append(data.strip()[:60])


def check_leaks() -> list[str]:
    errors: list[str] = []
    self_path = Path(__file__).resolve()
    for f in sorted(ROOT.rglob("*")):
        if not f.is_file() or ".git" in f.parts or f.resolve() == self_path:
            continue
        if f.suffix not in {".html", ".md", ".py", ".js", ".css", ".xml", ".yml", ".yaml"}:
            continue
        txt = f.read_text(errors="ignore")
        rel = str(f.relative_to(ROOT))
        for bad in FORBIDDEN_PATTERNS:
            if bad in txt:
                errors.append(f"Forbidden token {bad!r} in {rel}")
        if f.suffix == ".html":
            for m in re.finditer(r"data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)", txt):
                dec = base64.b64decode(m.group(1)).decode("utf-8", errors="ignore")
                for bad in FORBIDDEN_PATTERNS:
                    if bad in dec:
                        errors.append(f"Forbidden token {bad!r} in base64 SVG of {rel}")
    return errors


def check_html_and_links() -> tuple[list[str], list[tuple[str, str]]]:
    errors: list[str] = []
    js_blocks: list[tuple[str, str]] = []
    html_files = [f for f in sorted(ROOT.rglob("*.html")) if "_template" not in f.parts]
    id_map: dict[Path, set[str]] = {}
    all_links: list[tuple[Path, str]] = []

    for f in html_files:
        raw = f.read_text()
        rel = str(f.relative_to(ROOT))
        aud = HtmlAuditor(f)
        aud.feed(raw)
        if aud.stack:
            errors.append(f"Unclosed HTML tags in {rel}: {aud.stack}")
        if not aud.has_favicon:
            errors.append(f"Missing favicon <link rel='icon'> in {rel}")
        if not aud.has_og_title:
            errors.append(f"Missing OpenGraph og:title in {rel}")
        if aud.bare_backticks:
            errors.append(f"Bare Markdown backtick found in prose of {rel}: {aud.bare_backticks[:3]}")
        id_map[f.resolve()] = aud.ids
        for ref in aud.links:
            all_links.append((f, ref))
        for code in aud.js_blocks:
            js_blocks.append((rel, code))

    for src_file, ref in all_links:
        path_part, _, frag = ref.partition("#")
        if not path_part:
            target = src_file.resolve()
        elif path_part.startswith("/xllm-notes/"):
            target = (ROOT / path_part[len("/xllm-notes/"):]).resolve()
            if target.is_dir():
                target = (target / "index.html").resolve()
        else:
            target = (src_file.parent / path_part).resolve()
            if target.is_dir():
                target = (target / "index.html").resolve()
        rel = str(src_file.relative_to(ROOT))
        if not target.exists():
            errors.append(f"Broken relative link in {rel}: {ref}")
        elif frag and target in id_map and frag not in id_map[target]:
            errors.append(f"Broken anchor in {rel}: {ref} (missing #{frag})")

    print(f"  HTML: {len(html_files)} pages checked, {len(all_links)} internal links/anchors verified.")
    return errors, js_blocks


def check_js(js_blocks: list[tuple[str, str]]) -> list[str]:
    errors: list[str] = []
    if not shutil.which("node"):
        print("  JS: node not found, skipping node --check.")
        return errors
    res = subprocess.run(["node", "--check", str(ROOT / "assets/article.js")], capture_output=True, text=True)
    if res.returncode != 0:
        errors.append(f"assets/article.js syntax error: {res.stderr.strip()}")
    search_idx = ROOT / "assets/search-index.js"
    if not search_idx.exists():
        errors.append("Missing assets/search-index.js (run python3 scripts/gen_search_index.py)")
    else:
        res_idx = subprocess.run(["node", "--check", str(search_idx)], capture_output=True, text=True)
        if res_idx.returncode != 0:
            errors.append(f"assets/search-index.js syntax error: {res_idx.stderr.strip()}")
    with tempfile.TemporaryDirectory() as td:
        for idx, (rel, code) in enumerate(js_blocks):
            tf = Path(td) / f"block_{idx}.js"
            tf.write_text(code)
            res = subprocess.run(["node", "--check", str(tf)], capture_output=True, text=True)
            if res.returncode != 0:
                errors.append(f"Inline JS syntax error in {rel}: {res.stderr.strip()}")
    print(f"  JS: assets/article.js + {len(js_blocks)} inline blocks passed node --check.")
    return errors


def check_feed() -> list[str]:
    errors: list[str] = []
    feed_path = ROOT / "feed.xml"
    if not feed_path.exists():
        return ["Missing feed.xml"]
    before = feed_path.read_text()
    try:
        tree = ET.fromstring(before)
        entries = tree.findall("{http://www.w3.org/2005/Atom}entry")
    except ET.ParseError as exc:
        return [f"Invalid feed.xml XML: {exc}"]

    # Verify index.html card count matches feed.xml, sitemap.xml, and search-index.js
    index_text = (ROOT / "index.html").read_text()
    card_count = len(re.findall(r'<a class="card" href="', index_text))
    if len(entries) != card_count:
        errors.append(f"feed.xml has {len(entries)} entries but index.html has {card_count} cards (run python3 scripts/gen_feed.py)")

    sitemap_path = ROOT / "sitemap.xml"
    if not sitemap_path.exists():
        errors.append("Missing sitemap.xml (run python3 scripts/gen_feed.py)")
    else:
        try:
            sm = ET.fromstring(sitemap_path.read_text())
            urls = sm.findall("{http://www.sitemaps.org/schemas/sitemap/0.9}url")
            if len(urls) != card_count + 1:
                errors.append(f"sitemap.xml has {len(urls)} urls, expected {card_count + 1}")
        except ET.ParseError as exc:
            errors.append(f"Invalid sitemap.xml XML: {exc}")

    search_idx = ROOT / "assets/search-index.js"
    if search_idx.exists():
        txt = search_idx.read_text()
        indexed_pages = len(re.findall(r'\{"u":"', txt))
        if indexed_pages != card_count:
            errors.append(f"assets/search-index.js has {indexed_pages} pages, expected {card_count} (run python3 scripts/gen_search_index.py)")

    print(f"  RSS & Discovery: feed.xml ({len(entries)}), sitemap.xml ({card_count + 1}), search-index.js ({card_count}) synced with index.html.")
    return errors


def check_standalone_packer() -> list[str]:
    errors: list[str] = []
    sample = "notes/mtp3-xgrammar-constrained-decoding/index.html"
    with tempfile.TemporaryDirectory() as td:
        out = Path(td) / "standalone.html"
        res = subprocess.run(
            [sys.executable, str(ROOT / "scripts/pack_standalone.py"), sample, "-o", str(out)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        if res.returncode != 0 or not out.exists() or out.stat().st_size < 20000:
            errors.append(f"pack_standalone.py failed on {sample}: {res.stderr.strip()}")
    print("  Packer: pack_standalone.py verified.")
    return errors


def main() -> int:
    print("Running xLLM Notes site audit...")
    all_errors: list[str] = []
    all_errors.extend(check_leaks())
    html_errors, js_blocks = check_html_and_links()
    all_errors.extend(html_errors)
    all_errors.extend(check_js(js_blocks))
    all_errors.extend(check_feed())
    all_errors.extend(check_standalone_packer())

    if all_errors:
        print("\nAUDIT FAILED:")
        for err in all_errors:
            print(f"  - {err}")
        return 1
    print("\nALL CHECKS PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
