"""Builds the demo library (scripts/demo-library.mjs) and prints its sheet music to PDF with Chromium.

Without arguments it writes public/demo/, the demo the app ships (committed; regenerate after changing
demo-library.mjs). screenshots.py uses build() for a temporary copy.

    CHROMIUM=/usr/bin/chromium uv run --with playwright scripts/demo_files.py [OUT_DIR]
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import Browser, sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def build(browser: Browser, out: Path, today: str | None = None) -> None:
    """Writes the demo folder to `out`; sheet music comes as HTML in .render/ and is printed to PDF here."""
    cmd = ["node", str(ROOT / "scripts/demo-library.mjs"), str(out)] + (["--today", today] if today else [])
    subprocess.run(cmd, check=True, cwd=ROOT, stdout=subprocess.DEVNULL)
    render = out / ".render"
    page = browser.new_page()
    for html in sorted(render.rglob("*.html")):
        pdf = out / html.relative_to(render).with_suffix("")  # "x.pdf.html" -> "x.pdf"
        page.goto(html.as_uri())
        page.evaluate("document.fonts.ready")
        page.pdf(path=str(pdf), format="A4", prefer_css_page_size=True, print_background=True)
    page.close()
    shutil.rmtree(render)


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "public/demo"
    with sync_playwright() as pw:
        exe = os.environ.get("CHROMIUM")
        browser = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        build(browser, out)
        browser.close()
    total = 0
    for p in sorted(out.rglob("*")):
        if p.is_file():
            total += p.stat().st_size
            print(f"  {p.relative_to(out).as_posix()}  {p.stat().st_size / 1024:.1f} KB")
    print(f"{out}: {total / 1024:.0f} KB")


if __name__ == "__main__":
    main()
