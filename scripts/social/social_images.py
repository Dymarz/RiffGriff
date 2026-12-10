"""Renders the images for link previews and home screens into public/ (committed, see .gitignore):

- og-image.jpg (1200x630): link previews, from og_card.html (logo, tagline, the tour's song screenshot)
- apple-touch-icon.png (180x180), icon-192.png, icon-512.png: icon.svg full-bleed (square, without the
  cream border), since iOS and Android cut their own shape

Run after changing icon.svg or the song screenshot (scripts/screenshots.py):

    CHROMIUM=/usr/bin/chromium uv run --with playwright python scripts/social/social_images.py
"""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent.parent / "public"


def full_bleed_icon() -> str:
    """icon.svg with square corners and without its border ring."""
    svg = (PUBLIC / "icon.svg").read_text()
    svg = svg.replace('rx="14" ', "")
    return "\n".join(line for line in svg.splitlines() if 'stroke="#cdb98d"' not in line)


def main() -> None:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None)
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        page.goto((HERE / "og_card.html").as_uri())
        page.wait_for_load_state("networkidle")
        page.evaluate("document.fonts.ready")
        page.screenshot(path=str(PUBLIC / "og-image.jpg"), type="jpeg", quality=88)

        svg = full_bleed_icon()
        for name, size in [("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)]:
            page.set_viewport_size({"width": size, "height": size})
            sized = svg.replace("<svg ", f'<svg width="{size}" height="{size}" style="display:block" ', 1)
            page.set_content(f'<body style="margin:0">{sized}</body>')
            page.screenshot(path=str(PUBLIC / name))
        browser.close()
    print("wrote og-image.jpg, apple-touch-icon.png, icon-192.png, icon-512.png to", PUBLIC)


if __name__ == "__main__":
    main()
