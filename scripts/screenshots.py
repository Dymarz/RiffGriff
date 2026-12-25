"""Takes screenshots of the app with the demo library (scripts/demo-library.mjs) for the start page.

Needs a running build: `npm run build && npm run preview` (http://localhost:4173/).
Run with uv, which brings Playwright along:

    uv run --with playwright --with pillow scripts/screenshots.py [--url URL] [--theme ID ...] [--out DIR]

Without --out the images go to public/screenshots/ as WebP, the phone set (a 412x915 touch screen, for the tour
on phones) to public/screenshots/phone/. Some tour slides are composed from several captures (analysis,
notation views, the other device): tour_stage.html lays them out, compose() renders them. Chromium: the one Playwright installed
(`uv run --with playwright playwright install chromium`) or the path in $CHROMIUM.
"""

import argparse
import base64
import io
import os
import shutil
import sys
import tempfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import Browser, Page, sync_playwright

from demo_files import build as build_demo

ROOT = Path(__file__).resolve().parent.parent
TODAY = "2026-12-05"  # fixed, so the history charts look the same on every run
SIZE = {"width": 1440, "height": 900}
PHONE = {"width": 412, "height": 915}
# All shots are taken at 2x; computer shots are stored at 1x, phone shots at 1.5x (small for the precache).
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
    """Builds the demo folder (demo_files.py) in a temporary folder and returns its files as base64."""
    out = Path(tempfile.mkdtemp(prefix="riffgriff-demo-"))
    build_demo(browser, out, TODAY)
    files = [(p.relative_to(out).as_posix(), base64.b64encode(p.read_bytes()).decode())
             for p in sorted(out.rglob("*")) if p.is_file() and p.name != "index.json"]
    shutil.rmtree(out)
    return files


def save(page: Page, out: Path, name: str, phone=False) -> None:
    """Saves the viewport as <name>.webp: computers at 1440x900, phones at 618x1372 (both taken at 2x)."""
    if not phone:
        page.mouse.move(SIZE["width"] - 1, SIZE["height"] - 1)  # no hover highlights
    page.wait_for_timeout(400)
    img = Image.open(io.BytesIO(page.screenshot(animations="disabled"))).convert("RGB")
    img = img.resize(PHONE_STORED if phone else (SIZE["width"], SIZE["height"]), Image.LANCZOS)
    img.save(out / f"{name}.webp", quality=82 if phone else 86, method=6)
    print(f"  {name}.webp {img.width}x{img.height}")


def raw(page: Page, raw_dir: Path, name: str, locator=None) -> None:
    """A 2x PNG for the composed slides (tour_stage.html): the viewport or one element."""
    vp = page.viewport_size
    page.mouse.move(vp["width"] - 1, vp["height"] - 1)  # no hover highlights
    page.wait_for_timeout(400)
    target = locator if locator is not None else page
    target.screenshot(path=str(raw_dir / f"{name}.png"), animations="disabled")


def wait_for_score(page: Page) -> None:
    page.wait_for_selector(".at-surface svg, .at-surface-svg, .at-surface > div", timeout=30000)
    page.wait_for_timeout(1500)


def with_view(page: Page, url: str, path: str, view: str) -> None:
    """Opens a song with notation + tab, notation only or tab only (the per-device setting)."""
    page.evaluate(f"localStorage.setItem('riffgriff.notationView', '{view}')")
    page.goto(url + "#/song/" + path)
    page.reload()
    wait_for_score(page)
    # Start at the top: where the player scrolls to (the last loop) differs between the views.
    page.evaluate("document.querySelector('.score-scroll').scrollTop = 0")


ROMANCE = "Classical%2FRomance.gp"
GALLOP = "Metal%2FIron%20Gallop.gp"


def history_pieces(page: Page, url: str, raw_dir: Path, prefix: str) -> None:
    """Calendar (November, a full month), the Songs timeline over 4 weeks with Iron Gallop opened."""
    page.goto(url + "#/history")
    page.wait_for_selector(".history-bar")
    page.get_by_role("tab", name="Overview").click()
    page.wait_for_timeout(500)
    if prefix == "d":
        page.screenshot(path=str(raw_dir / "d-history-bar.png"), clip={"x": 0, "y": 0, "width": 1440, "height": 50})
        raw(page, raw_dir, "d-stats", page.locator(".stats"))
        raw(page, raw_dir, "d-weeks", page.locator(".history section").first)
    page.get_by_role("button", name="Previous month").click()
    raw(page, raw_dir, f"{prefix}-calendar", page.locator(".calendar-card"))
    page.get_by_role("tab", name="Songs").click()
    page.get_by_role("button", name="4 weeks").click()
    page.locator(".tl-row", has_text="Iron Gallop").first.click()
    page.wait_for_timeout(500)
    raw(page, raw_dir, f"{prefix}-timeline", page.locator(".timeline-card"))


def shoot(page: Page, url: str, out: Path, raw_dir: Path) -> None:
    page.goto(url)
    page.wait_for_selector(".start")
    page.get_by_role("button", name="Choose your tab folder").click()
    page.wait_for_selector(".today-plan")
    page.wait_for_selector(".tp-observation")  # chosen on the first look, then saved
    page.get_by_text("Saved", exact=True).first.wait_for()
    save(page, out, "today")

    page.goto(url + "#/library")
    page.wait_for_selector("table.songs")
    save(page, out, "library")

    page.goto(url + "#/song/" + ROMANCE)
    wait_for_score(page)
    save(page, out, "song")  # also the Open Graph image (index.html)

    page.goto(url + "#/song/" + GALLOP)
    wait_for_score(page)
    save(page, out, "song-sections")
    page.keyboard.press("f")
    page.wait_for_timeout(1500)
    save(page, out, "focus")
    page.keyboard.press("f")

    for view in ["both", "score", "tab"]:
        with_view(page, url, ROMANCE, view)
        raw(page, raw_dir, f"d-romance-{view}")
    page.evaluate("localStorage.setItem('riffgriff.notationView', 'both')")

    page.goto(url + "#/history")
    page.wait_for_selector(".history-bar")
    page.get_by_role("tab", name="Songs").click()
    history_pieces(page, url, raw_dir, "d")


def shoot_phone(page: Page, url: str, out: Path, raw_dir: Path) -> None:
    """The phone tour: full screens (412x915); analysis and the other device composed (tour_stage.html)."""
    page.goto(url)
    page.wait_for_selector(".start")
    page.get_by_role("button", name="Choose your tab folder").click()
    page.wait_for_selector(".today-plan")
    save(page, out, "today", phone=True)
    raw(page, raw_dir, "p-today")

    page.goto(url + "#/library")
    page.wait_for_selector(".phone-list")
    save(page, out, "library", phone=True)

    # Practice: the player with the section chips on top.
    page.goto(url + "#/song/" + ROMANCE)
    wait_for_score(page)
    save(page, out, "song-sections", phone=True)
    raw(page, raw_dir, "p-song")

    # Focus mode: only the score and the focus bar.
    page.goto(url + "#/song/" + GALLOP)
    wait_for_score(page)
    page.get_by_role("button", name="Focus mode: only the score").click()
    page.wait_for_timeout(1500)
    save(page, out, "focus", phone=True)
    page.get_by_role("button", name="Leave focus mode").click()

    # Notation or tab: the real switch in the drawer's Sound tab, the score behind it in tab only.
    with_view(page, url, ROMANCE, "tab")
    page.locator(".phone-player .more").click()
    page.locator(".song-drawer").get_by_role("tab", name="Sound").click()
    page.wait_for_timeout(500)
    # A native select can't be captured open: draw the picker Chrome on Android shows for it (a dialog in the
    # middle with the options and the chosen one marked).
    page.evaluate("""() => {
      const sel = document.querySelector('.song-drawer .notation-view-select select');
      const dim = document.createElement('div');
      dim.style.cssText = 'position:fixed;inset:0;z-index:20000;background:#000a;display:grid;place-items:center';
      const box = document.createElement('div');
      box.style.cssText = 'width:80%;background:var(--bg2);border-radius:18px;padding:0.5rem 0;box-shadow:0 12px 40px #000c';
      const head = document.createElement('div');
      head.textContent = sel.closest('label').querySelector('span').textContent;
      head.style.cssText = 'padding:0.8rem 1.4rem 0.4rem;font-weight:600;font-size:1.1rem;color:var(--fg)';
      box.append(head);
      for (const o of sel.options) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;gap:1rem;padding:0.95rem 1.4rem;font-size:1.05rem;color:var(--fg)';
        const dot = document.createElement('span');
        dot.style.cssText = 'width:20px;height:20px;border-radius:50%;box-sizing:border-box;border:2px solid ' +
          (o.selected ? 'var(--accent);background:radial-gradient(var(--accent) 45%, transparent 50%)' : 'var(--muted)');
        row.append(dot, o.text);
        box.append(row);
      }
      dim.append(box);
      document.body.append(dim);
    }""")
    save(page, out, "notation", phone=True)
    page.reload()
    wait_for_score(page)

    for view in ["both", "score", "tab"]:
        with_view(page, url, ROMANCE, view)
        raw(page, raw_dir, f"p-romance-{view}")
    page.evaluate("localStorage.setItem('riffgriff.notationView', 'both')")

    page.goto(url + "#/history")
    page.wait_for_selector(".history-bar")
    page.get_by_role("tab", name="Songs").click()
    raw(page, raw_dir, "p-history-songs")
    history_pieces(page, url, raw_dir, "p")


def compose(browser: Browser, raw_dir: Path, out: Path) -> None:
    """Renders the composed slides of tour_stage.html from the raw captures."""
    shutil.copy(ROOT / "scripts/tour_stage.html", raw_dir / "stage.html")
    page = browser.new_page(viewport={"width": 1500, "height": 1400}, device_scale_factor=2)
    page.goto((raw_dir / "stage.html").as_uri())
    page.wait_for_timeout(800)
    for section in page.locator("section[id]").all():
        name = section.get_attribute("id")
        phone = name.endswith("-phone")
        img = Image.open(io.BytesIO(section.screenshot())).convert("RGB")
        img = img.resize(PHONE_STORED if phone else (SIZE["width"], SIZE["height"]), Image.LANCZOS)
        target = out / "phone" if phone else out
        file = name.removesuffix("-phone")
        img.save(target / f"{file}.webp", quality=82 if phone else 86, method=6)
        print(f"  {'phone/' if phone else ''}{file}.webp {img.width}x{img.height}")
    page.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:4173/")
    ap.add_argument("--theme", action="append", help="theme id(s); default: amp")
    ap.add_argument("--out", type=Path, default=ROOT / "public/screenshots")
    ap.add_argument("--raw", type=Path, help="keep the raw captures for tour_stage.html here (to tune its layout)")
    args = ap.parse_args()

    with sync_playwright() as pw:
        exe = os.environ.get("CHROMIUM")
        browser = pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
        files = demo_files(browser)
        for theme in args.theme or ["amp"]:
            out = args.out if not args.theme or len(args.theme) == 1 else args.out / theme
            (out / "phone").mkdir(parents=True, exist_ok=True)
            raw_dir = args.raw or Path(tempfile.mkdtemp(prefix="riffgriff-tour-"))
            raw_dir.mkdir(parents=True, exist_ok=True)
            print(f"{theme} -> {out}")
            for phone in (False, True):
                if phone:
                    ctx = browser.new_context(viewport=PHONE, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block")
                else:
                    ctx = browser.new_context(viewport=SIZE, device_scale_factor=2, service_workers="block")
                # Screenshots are English in every language of the app.
                ctx.add_init_script(INIT + CLOCK + f"localStorage.setItem('riffgriff.theme', '{theme}'); localStorage.setItem('riffgriff.lang', 'en');")
                page = ctx.new_page()
                page.goto(args.url)
                page.evaluate(WRITE_FILES, files)
                (shoot_phone if phone else shoot)(page, args.url, out / "phone" if phone else out, raw_dir)
                ctx.close()
            compose(browser, raw_dir, out)
            if not args.raw:
                shutil.rmtree(raw_dir)
        browser.close()


if __name__ == "__main__":
    sys.exit(main())
