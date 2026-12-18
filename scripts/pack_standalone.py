#!/usr/bin/env python3
"""Inline assets/theme.css and assets/article.js into a single standalone HTML file.

Usage:
    python3 scripts/pack_standalone.py notes/ascend-910a3-kernel-pitfalls/index.html
    python3 scripts/pack_standalone.py notes/ascend-910a3-kernel-pitfalls/index.html -o /tmp/a3-pitfalls.html
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path


def pack(html_path: Path, out_path: Path) -> None:
    html_path = html_path.resolve()
    base_dir = html_path.parent
    src = html_path.read_text(encoding="utf-8")

    def inline_css(match: re.Match[str]) -> str:
        href = match.group(1)
        target = (base_dir / href).resolve()
        if not target.is_file():
            return match.group(0)
        css = target.read_text(encoding="utf-8")
        return f"<style>\n/* inlined: {href} */\n{css}\n</style>"

    def inline_js(match: re.Match[str]) -> str:
        href = match.group(1)
        target = (base_dir / href).resolve()
        if not target.is_file():
            return match.group(0)
        js = target.read_text(encoding="utf-8")
        return f"<script>\n/* inlined: {href} */\n{js}\n</script>"

    packed = re.sub(
        r'<link\s+rel="stylesheet"\s+href="([^"]+)">',
        inline_css,
        src,
    )
    packed = re.sub(
        r'<script(?:\s+defer)?\s+src="([^"]+)"></script>',
        inline_js,
        packed,
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(packed, encoding="utf-8")
    print(f"Wrote standalone HTML ({len(packed):,} bytes): {out_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Pack an xLLM Notes page into a single standalone HTML file.")
    parser.add_argument("input", type=Path, help="Path to article HTML (e.g., notes/<slug>/index.html)")
    parser.add_argument("-o", "--output", type=Path, default=None, help="Output standalone HTML path")
    args = parser.parse_args()

    in_path: Path = args.input
    if not in_path.is_file():
        raise SystemExit(f"Input file not found: {in_path}")

    slug = in_path.parent.name if in_path.name == "index.html" else in_path.stem
    out_path = args.output or Path(f"/tmp/{slug}-standalone.html")
    pack(in_path, out_path)


if __name__ == "__main__":
    main()
