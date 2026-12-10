"""Renders the images for link previews and home screens into public/ (committed, see .gitignore):

- og-image.jpg (1200x630): link previews, from og_card.html (logo, tagline, the tour's song screenshot)
- ../.github/readme-video.jpg (1280x720): the README's link to the promo video, a frame of
  public/video/riffgriff-wide.mp4 at 1 s with a play button (needs ffmpeg)
- apple-touch-icon.png (180x180), icon-192.png, icon-512.png: icon.svg full-bleed (square, without the
  cream border), since iOS and Android cut their own shape

Run after changing icon.svg or the song screenshot (scripts/screenshots.py):

    CHROMIUM=/usr/bin/chromium uv run --with playwright python scripts/social/social_images.py
"""

import base64
import os
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
PUBLIC = ROOT / "public"
PLAY = (
    '<div style="position:absolute;left:50%;top:50%;width:120px;height:120px;translate:-50% -50%;border-radius:50%;'
    'background:#c8102e;box-shadow:0 10px 40px rgb(0 0 0 / 0.6)"><div style="position:absolute;left:54%;top:50%;'
    'translate:-40% -50%;border-left:40px solid #fff;border-block:24px solid transparent"></div></div>'
)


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

        frame = subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-ss", "1", "-i", str(PUBLIC / "video/riffgriff-wide.mp4"), "-frames:v", "1",
             "-vf", "scale=1280:-1", "-f", "image2", "-c:v", "png", "-"],
            check=True, capture_output=True,
        ).stdout
        page.set_viewport_size({"width": 1280, "height": 720})
        img = "data:image/png;base64," + base64.b64encode(frame).decode()
        page.set_content(f'<body style="margin:0;position:relative"><img src="{img}" style="display:block">{PLAY}</body>')
        page.screenshot(path=str(ROOT / ".github/readme-video.jpg"), type="jpeg", quality=85)

        svg = full_bleed_icon()
        for name, size in [("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512)]:
            page.set_viewport_size({"width": size, "height": size})
            sized = svg.replace("<svg ", f'<svg width="{size}" height="{size}" style="display:block" ', 1)
            page.set_content(f'<body style="margin:0">{sized}</body>')
            page.screenshot(path=str(PUBLIC / name))
        browser.close()
    print("wrote .github/readme-video.jpg and og-image.jpg, apple-touch-icon.png, icon-192.png, icon-512.png in", PUBLIC)


if __name__ == "__main__":
    main()
