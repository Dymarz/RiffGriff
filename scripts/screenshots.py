"""Takes screenshots of the app with the demo library (scripts/demo-library.mjs) for the start page.

Needs a running build: `npm run build && npm run preview` (http://localhost:4173/).
Run with uv, which brings Playwright along:

    uv run --with playwright --with pillow scripts/screenshots.py [--url URL] [--theme ID ...] [--out DIR] [--phone]

Without --out the images go to public/screenshots/ as WebP; with --phone (a 412x915 touch screen, for the tour
on phones) to public/screenshots/phone/. Chromium: the one Playwright installed
(`uv run --with playwright playwright install chromium`) or the path in $CHROMIUM.
"""

import argparse
import base64
import io
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import Browser, Page, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
TODAY = "2026-12-05"  # fixed, so the history charts look the same on every run
SIZE = {"width": 1440, "height": 900}
PHONE = {"width": 412, "height": 915}
# Phone shots are taken at 2x and stored at 1.5x: sharp enough on a phone, and small for the precache.
PHONE_STORED = (618, 1372)

# showDirectoryPicker can't be automated: hand the app a folder in the origin private file system.
INIT = """
window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('demo', { create: true });
for (const proto of [FileSystemHandle.prototype]) {
  proto.queryPermission ??= async () => 'granted';
  proto.requestPermission ??= async () => 'granted';
}
"""

# Freezes the clock at TODAY (evening), so "last practiced" and the calendar match the demo data.
CLOCK = f"""
{{
  const fixed = new Date('{TODAY}T20:00:00').getTime();
  const start = Date.now();
  const RealDate = Date;
  class FakeDate extends RealDate {{
    constructor(...a) {{ super(...(a.length ? a : [fixed + (RealDate.now() - start)])); }}
    static now() {{ return fixed + (RealDate.now() - start); }}
  }}
  globalThis.Date = FakeDate;
}}
"""

WRITE_FILES = """
async (files) => {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry('demo', { recursive: true }).catch(() => {});
  const demo = await root.getDirectoryHandle('demo', { create: true });
  for (const [path, b64] of files) {
    const parts = path.split('/');
    let d = demo;
    for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true });
    const w = await (await d.getFileHandle(parts.at(-1), { create: true })).createWritable();
    await w.write(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    await w.close();
  }
}
"""


def demo_files(browser: Browser) -> list[tuple[str, str]]:
    """Builds the demo folder; sheet music comes as HTML in .render/ and is printed to PDF here."""
    out = Path(tempfile.mkdtemp(prefix="riffgriff-demo-"))
    subprocess.run(["node", str(ROOT / "scripts/demo-library.mjs"), str(out), "--today", TODAY], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    render = out / ".render"
    page = browser.new_page()
    for html in sorted(render.rglob("*.html")):
        pdf = out / html.relative_to(render).with_suffix("")  # "x.pdf.html" -> "x.pdf"
        page.goto(html.as_uri())
        page.evaluate("document.fonts.ready")
        page.pdf(path=str(pdf), format="A4", prefer_css_page_size=True, print_background=True)
    page.close()
    shutil.rmtree(render)
    return [(p.relative_to(out).as_posix(), base64.b64encode(p.read_bytes()).decode())
            for p in sorted(out.rglob("*")) if p.is_file()]


def save(page: Page, out: Path, name: str, clip=None, phone=False) -> None:
    if not phone:
        page.mouse.move(SIZE["width"] - 1, SIZE["height"] - 1)  # no hover highlights
    page.wait_for_timeout(400)
    png = page.screenshot(clip=clip, animations="disabled")
    img = Image.open(io.BytesIO(png))
    if phone:
        img = img.convert("RGB").resize(PHONE_STORED, Image.LANCZOS)
    img.save(out / f"{name}.webp", quality=82 if phone else 86, method=6)
    print(f"  {name}.webp {img.width}x{img.height}")


def wait_for_score(page: Page) -> None:
    page.wait_for_selector(".at-surface svg, .at-surface-svg, .at-surface > div", timeout=30000)
    page.wait_for_timeout(1500)


def shoot(page: Page, url: str, out: Path) -> None:
    page.goto(url)
    page.wait_for_selector(".start")
    page.get_by_role("button", name="Choose your tab folder").click()
    page.wait_for_selector(".today-plan")
    save(page, out, "today")

    page.goto(url + "#/library")
    page.wait_for_selector("table.songs")
    save(page, out, "library")

    page.goto(url + "#/song/" + "Classical%2FRomance.gp")
    wait_for_score(page)
    save(page, out, "song")

    page.goto(url + "#/song/" + "Metal%2FIron%20Gallop.gp")
    wait_for_score(page)
    save(page, out, "song-sections")

    page.goto(url + "#/song/" + "Folk%2FHouse%20of%20the%20Rising%20Sun.gp")
    wait_for_score(page)
    page.get_by_role("button", name="Tempo trainer").click()
    save(page, out, "trainer")

    page.goto(url + "#/song/" + "Classical%2FPetzold%2FMinuet%20in%20G.pdf")
    page.wait_for_selector("canvas", timeout=30000)
    page.wait_for_timeout(1500)
    save(page, out, "sheet")

    page.goto(url + "#/history")
    page.wait_for_selector(".history-bar")
    save(page, out, "history")
    page.get_by_role("tab", name="Songs").click()
    save(page, out, "history-songs")


def shoot_phone(page: Page, url: str, out: Path) -> None:
    """The same tour slides on a phone: player bar at the bottom, the rest in the ⋯ drawer."""
    save_ = lambda name: save(page, out, name, phone=True)
    page.goto(url)
    page.wait_for_selector(".start")
    page.get_by_role("button", name="Choose your tab folder").click()
    page.wait_for_selector(".today-plan")
    save_("today")

    page.goto(url + "#/library")
    page.wait_for_selector(".phone-list")
    save_("library")

    page.goto(url + "#/song/" + "Classical%2FRomance.gp")
    wait_for_score(page)
    save_("song")

    # Sections: the ⋯ drawer, scrolled to the sections panel.
    page.goto(url + "#/song/" + "Metal%2FIron%20Gallop.gp")
    wait_for_score(page)
    page.locator(".phone-player .more").click()
    page.evaluate("document.querySelector('.song-drawer .phone-notes').scrollIntoView({block: 'start'})")
    save_("song-sections")
    page.locator(".song-drawer .drawer-close").click()

    page.goto(url + "#/song/" + "Folk%2FHouse%20of%20the%20Rising%20Sun.gp")
    wait_for_score(page)
    page.locator(".phone-player .more").click()
    page.locator(".song-drawer").get_by_role("button", name="Tempo trainer").click()
    page.locator(".song-drawer .drawer-close").click()
    save_("trainer")

    page.goto(url + "#/song/" + "Classical%2FPetzold%2FMinuet%20in%20G.pdf")
    page.wait_for_selector("canvas", timeout=30000)
    page.wait_for_timeout(1500)
    save_("sheet")

    page.goto(url + "#/history")
    page.wait_for_selector(".history-bar")
    save_("history")
    page.get_by_role("tab", name="Songs").click()
    page.evaluate("document.querySelector('.timeline-card').scrollIntoView({block: 'start'})")
    save_("history-songs")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:4173/")
    ap.add_argument("--theme", action="append", help="theme id(s); default: amp")
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--phone", action="store_true", help="phone screenshots (412x915, touch) for the tour on phones")
    args = ap.parse_args()
    if args.out is None:
        args.out = ROOT / ("public/screenshots/phone" if args.phone else "public/screenshots")

    with sync_playwright() as pw:
        exe = os.environ.get("CHROMIUM")
        browser = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        files = demo_files(browser)
        for theme in args.theme or ["amp"]:
            out = args.out if not args.theme or len(args.theme) == 1 else args.out / theme
            out.mkdir(parents=True, exist_ok=True)
            print(f"{theme} -> {out}")
            if args.phone:
                ctx = browser.new_context(viewport=PHONE, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
            else:
                ctx = browser.new_context(viewport=SIZE, device_scale_factor=1, service_workers="block")
            # Screenshots are English in every language of the app.
            ctx.add_init_script(INIT + CLOCK + f"localStorage.setItem('riffgriff.theme', '{theme}'); localStorage.setItem('riffgriff.lang', 'en');")
            page = ctx.new_page()
            page.goto(args.url)
            page.evaluate(WRITE_FILES, files)
            (shoot_phone if args.phone else shoot)(page, args.url, out)
            ctx.close()
        browser.close()


if __name__ == "__main__":
    sys.exit(main())
