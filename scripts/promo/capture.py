"""Records app footage for the promo videos from the built-in demo (needs `vite preview` on :4173).

    uv run --with playwright python scripts/promo/capture.py OUTDIR [--lang de|en] [--shot NAME ...]

Each playing shot becomes OUTDIR/<lang>/<shot>/ with 30 fps JPEG frames (f00000.jpg …) and meta.json; each still
becomes OUTDIR/<lang>/<still>.png. meta.json holds `bar2`: the time (s, in the clip) at which the second bar played
starts, so the separately rendered audio (render_audio.mjs) lines up with the moving cursor.
"""
import argparse, base64, json, os, re, shutil, time
from pathlib import Path
from playwright.sync_api import sync_playwright, Page

URL = "http://localhost:4173/"
FPS = 30
DESKTOP = dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1.5)
PHONE = dict(viewport={"width": 412, "height": 915}, device_scale_factor=2, is_mobile=True, has_touch=True)
SONGS = {"romance": "Classical%2FRomance.gp", "gallop": "Metal%2FIron%20Gallop.gp",
         "rising": "Folk%2FHouse%20of%20the%20Rising%20Sun.gp", "shuffle": "Blues%2FRiffgriff%20Shuffle.gp"}

# Notes when the bar cursor first moves, i.e. the second bar played starts (Date.now(), same clock as the screencast timestamps).
WATCH_CURSOR = """() => { window.__moved = null; const c = document.querySelector('.at-cursor-bar');
  const start = c.style.transform;
  const t = setInterval(() => { if (c.style.transform !== start) { window.__moved = Date.now(); clearInterval(t); } }, 2); }"""


def open_demo(p: Page) -> None:
    p.goto(URL); p.wait_for_selector(".start")
    p.locator("button", has_text="Demo").first.click()
    p.wait_for_selector(".today-plan"); p.wait_for_timeout(800)


def open_song(p: Page, song: str) -> None:
    p.goto(URL + "#/song/" + SONGS[song])
    p.wait_for_selector(".at-surface svg, .at-surface > div", timeout=30000)
    p.wait_for_function("!document.querySelector('.play.primary').disabled", timeout=30000)
    p.wait_for_timeout(1200)


def full_song(p: Page, phone: bool) -> None:
    """Loop off, 100 % tempo. Playback starts where the demo's loop started (bar 5 in the demo songs)."""
    if phone:
        loop = p.locator(".phone-player button").nth(1)
        if "active" in (loop.get_attribute("class") or ""): loop.click()
        for _ in range(12):
            if p.locator(".phone-tempo").inner_text().startswith("100"): break
            p.locator(".phone-player button[aria-label]").nth(1).click(); p.wait_for_timeout(60)
    else:
        loop = p.locator(".controls .group").first.locator("button").first
        if "active" in (loop.get_attribute("class") or ""): loop.click()
        p.locator(".tempo-value").dblclick()
    p.evaluate("window.scrollTo(0,0); document.querySelectorAll('*').forEach(e => { if (e.scrollTop) e.scrollTop = 0; })")
    p.wait_for_timeout(600)


def play(p: Page, seconds: float, phone: bool) -> dict:
    p.evaluate(WATCH_CURSOR)
    p.mouse.move(5, 5) if not phone else None
    p.locator(".phone-player .play" if phone else ".controls .play").click()
    p.wait_for_timeout(int(seconds * 1000))
    return {"bar2": p.evaluate("window.__moved") / 1000}


SHOTS = {
    # name: (phone, song, seconds of playback)
    "d_romance": (False, "romance", 10),
    "d_gallop": (False, "gallop", 10),
    "p_romance": (True, "romance", 10),
    "p_gallop": (True, "gallop", 10),
}
# A visible pointer for the recordings (headless screenshots have none): an arrow that follows the mouse and a
# ring on every press; on touch screens only the ring.
HIDE = """addEventListener('DOMContentLoaded', () => { const s = document.createElement('style');
  s.textContent = '.demo-bar, .toast { display: none !important; }'; document.head.append(s); });"""

POINTER = """
addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = `#promo-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 26px; height: 26px;
      filter: drop-shadow(0 2px 3px rgb(0 0 0 / .5)); transition: none; }
    .promo-ring { position: fixed; z-index: 2147483646; pointer-events: none; width: 54px; height: 54px; margin: -27px 0 0 -27px;
      border-radius: 50%; border: 3px solid rgb(255 255 255 / .9); background: rgb(255 107 111 / .35); animation: promo-ring .6s ease-out forwards; }
    @keyframes promo-ring { from { transform: scale(.3); opacity: 1 } to { transform: scale(1.25); opacity: 0 } }`;
  document.head.appendChild(st);
  const c = document.createElement('div');
  c.id = 'promo-cursor';
  c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-6.5 1.2 3.8 7.3-3 1.5-3.8-7.4L4 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  if (!matchMedia('(pointer: coarse)').matches) document.body.appendChild(c);
  addEventListener('pointermove', (e) => { c.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 2}px)`; }, true);
  addEventListener('pointerdown', (e) => {
    const r = document.createElement('div');
    r.className = 'promo-ring';
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 700);
  }, true);
});
"""


def glide(p: Page, target, ms: int = 700) -> None:
    """Moves the mouse to the middle of a locator (or to an (x, y) point) in an eased, visible motion."""
    if isinstance(target, tuple):
        x, y = target
    else:
        b = target.bounding_box()
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    x0, y0 = getattr(p, "_promo_xy", (700, 500))
    n = max(2, ms // 16)
    for i in range(1, n + 1):
        k = i / n
        k = 1 - (1 - k) ** 3
        p.mouse.move(x0 + (x - x0) * k, y0 + (y - y0) * k)
        p._promo_log.append((time.time(), x0 + (x - x0) * k, y0 + (y - y0) * k))
        p.wait_for_timeout(16)
    p._promo_xy = (x, y)


def click(p: Page, target, ms: int = 700, pause: int = 250) -> None:
    glide(p, target, ms)
    p.wait_for_timeout(120)
    p.mouse.down(); p.wait_for_timeout(90); p.mouse.up()
    p.wait_for_timeout(pause)


def tap(p: Page, target, pause: int = 300) -> None:
    b = target.bounding_box()
    x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
    p._promo_log.append((time.time(), x, y))
    p.touchscreen.tap(x, y)
    p.wait_for_timeout(pause)


def flow_sections(p: Page) -> None:
    """Iron Gallop: loop the chorus, open the tempo trainer, start it, confirm a clean run."""
    p.wait_for_timeout(400)
    click(p, p.locator(".section-bar .chip", has_text="Chorus"), 800, 1500)
    click(p, p.locator(".controls button", has_text="Trainer"), 800, 500)
    click(p, p.locator(".trainer button.primary"), 700, 2000)
    click(p, p.locator(".section-bar .chip-clean"), 800, 1800)


def flow_routine(p: Page) -> None:
    """Plan: suggest songs for today, then tick off the first two items."""
    p.wait_for_timeout(600)
    click(p, p.locator(".today-plan .segmented button").nth(1), 900, 1300)
    click(p, p.locator(".tp-check:not(.on)").first, 800, 900)
    click(p, p.locator(".tp-check:not(.on)").first, 700, 1600)


def flow_notation(p: Page) -> None:
    """Romance: switch the head's view: tab → notation → notation + tab."""
    p.wait_for_timeout(600)
    seg = p.locator(".notation-view button")
    for i in (2, 1, 0):
        click(p, seg.nth(i), 800, 1500)


def flow_focus(p: Page) -> None:
    """Iron Gallop: focus mode, play, a step faster, ✓ Clean."""
    p.wait_for_timeout(600)
    click(p, p.locator(".score-tools button").last, 900, 1200)
    bar = p.locator(".focus-bar")
    click(p, bar.locator(".play"), 800, 2200)
    click(p, bar.locator("button[aria-label^='Faster']"), 700, 900)
    click(p, bar.locator(".clean-button"), 700, 1800)


SCROLL = """(y) => new Promise((done) => { const e = [...document.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 50
  && /auto|scroll/.test(getComputedStyle(x).overflowY)) || document.scrollingElement; const y0 = e.scrollTop, s = performance.now();
  const go = (n) => { const k = Math.min(1, (n - s) / 1100); e.scrollTop = y0 + (y - y0) * (1 - Math.pow(1 - k, 3)); k < 1 ? requestAnimationFrame(go) : done(); };
  requestAnimationFrame(go); })"""


def flow_library(p: Page) -> None:
    """Library: filter by status, then by a tag, then open a song's details."""
    p.wait_for_timeout(400)
    st = p.locator(".toolbar select").first
    click(p, st, 800, 200)
    st.select_option(value="learning")
    p.wait_for_timeout(1000)
    click(p, p.locator(".tag-filter > button"), 700, 600)
    click(p, p.locator(".tag-list li", has_text="Classical").locator("button.tri.inc"), 700, 900)
    p.keyboard.press("Escape"); p.wait_for_timeout(500)
    click(p, p.locator("table.songs tbody tr", has_text="Romance"), 800, 1800)


def flow_history(p: Page) -> None:
    """History: switch the range to 12 months, scroll to the calendar, then the Songs timeline; open one song."""
    p.wait_for_timeout(400)
    rf = p.locator(".range-filter button")
    click(p, rf.last, 900, 1300)
    glide(p, (720, 560), 500)
    p.evaluate(SCROLL, 640); p.wait_for_timeout(1500)
    p.evaluate(SCROLL, 0); p.wait_for_timeout(300)
    click(p, p.locator(".history-bar .tabs button").nth(1), 800, 1200)
    click(p, p.locator(".tl-row", has_text="Greensleeves"), 800, 500)  # opens its tempo history below the row
    glide(p, (720, 420), 400)
    p.evaluate(SCROLL, 380); p.wait_for_timeout(2600)


REVEAL = """(el) => new Promise((done) => { const e = [...document.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 50
  && /auto|scroll/.test(getComputedStyle(x).overflowY) && x.contains(el)) || document.scrollingElement;
  const r = el.getBoundingClientRect(); if (r.top > 90 && r.bottom < innerHeight - 110) return done();
  const y0 = e.scrollTop, y = y0 + r.top - innerHeight * 0.4, s = performance.now();
  const go = (n) => { const k = Math.min(1, (n - s) / 700); e.scrollTop = y0 + (y - y0) * (1 - Math.pow(1 - k, 3)); k < 1 ? requestAnimationFrame(go) : done(); };
  requestAnimationFrame(go); })"""


def ptap(p: Page, target, pause: int = 500) -> None:
    """Phone: scrolls the target into view smoothly if needed, then taps it."""
    target.evaluate(REVEAL)
    p.wait_for_timeout(150)
    tap(p, target, pause)


def flow_p_library(p: Page) -> None:
    """Phone library: Filter → status Learning and tag Classical, show, open a song's details."""
    p.wait_for_timeout(600)
    ptap(p, p.locator(".filter-button"), 900)
    d = p.locator(".filter-drawer")
    ptap(p, d.locator(".status-learning"), 700)
    ptap(p, d.locator(".tag-list li", has_text="Classical").locator("button.tri.inc"), 800)
    ptap(p, d.locator(".filter-drawer-actions .primary"), 1100)
    ptap(p, p.locator(".phone-list li", has_text="Romance").locator(".pl-more"), 2000)


def flow_p_sections(p: Page) -> None:
    """Phone, Iron Gallop: loop the chorus, play, tempo trainer and ✓ Clean from the drawer."""
    p.wait_for_timeout(500)
    ptap(p, p.locator(".section-bar .chip", has_text="Chorus"), 900)
    ptap(p, p.locator(".phone-player .play"), 1500)
    ptap(p, p.locator(".phone-player .more"), 800)
    d = p.locator(".song-drawer")
    ptap(p, d.locator(".drawer-row", has_text=re.compile("trainer", re.I)).locator(".toggle"), 700)
    ptap(p, d.locator(".drawer-close"), 700)
    ptap(p, p.locator(".trainer button.primary"), 2200)
    if not d.locator(".clean-button").is_visible():  # starting the trainer on the score closed the drawer
        ptap(p, p.locator(".phone-player .more"), 800)
        ptap(p, d.locator(".drawer-tabs button").first, 600)
    ptap(p, d.locator(".clean-button"), 1600)
    ptap(p, d.locator(".drawer-close"), 1200)


def flow_p_routine(p: Page) -> None:
    """Phone Plan: ⋯ → suggest songs for today, then tick off the first item."""
    p.wait_for_timeout(700)
    ptap(p, p.locator(".tp-menu"), 900)
    ptap(p, p.locator(".tp-menu-drawer .drawer-row").nth(1), 1300)
    ptap(p, p.locator(".tp-check:not(.on)").first, 900)
    ptap(p, p.locator(".tp-check:not(.on)").first, 1600)


def flow_p_notation(p: Page) -> None:
    """Phone, Romance: ⋯ → Sound, switch Show: tab → notation → both, close the drawer."""
    p.wait_for_timeout(600)
    ptap(p, p.locator(".phone-player .more"), 800)
    d = p.locator(".song-drawer")
    ptap(p, d.locator(".drawer-tabs button").nth(2), 800)
    sel = d.locator(".notation-view-select select")
    for v in ["tab", "score", "both"]:
        ptap(p, sel, 150)
        sel.select_option(value=v); p.wait_for_timeout(1500)
    ptap(p, d.locator(".drawer-close"), 1000)


def flow_p_focus(p: Page) -> None:
    """Phone, Iron Gallop: focus mode, play, a step faster, ✓ Clean."""
    p.wait_for_timeout(600)
    ptap(p, p.locator(".score-tools button").last, 1200)
    bar = p.locator(".focus-bar")
    ptap(p, bar.locator(".play"), 2200)
    ptap(p, bar.locator(".phone-tempo + button"), 900)
    ptap(p, bar.locator(".clean-button"), 1800)


def flow_p_history(p: Page) -> None:
    """Phone history: 12 months, scroll through the overview, the Songs ranking, open one song."""
    p.wait_for_timeout(500)
    ptap(p, p.locator(".range-filter button").last, 1100)
    p.evaluate(SCROLL, 900); p.wait_for_timeout(1300)
    p.evaluate(SCROLL, 0); p.wait_for_timeout(400)
    ptap(p, p.locator(".history-bar .tabs button").nth(1), 1100)
    ptap(p, p.locator(".tl-row", has_text="Greensleeves"), 2600)


def flow_phone(p: Page) -> None:
    """Phone: Today, scroll to the plan, tap Practice on Iron Gallop, play."""
    p.wait_for_timeout(900)
    # the page scrolls inside the app shell, not the document
    p.evaluate("(() => { const e = [...document.querySelectorAll('*')].find((x) => x.scrollHeight > x.clientHeight + 50"
               " && /auto|scroll/.test(getComputedStyle(x).overflowY)) || document.scrollingElement; const s = performance.now();"
               " const go = (n) => { const k = Math.min(1, (n - s) / 900); e.scrollTop = 250 * (1 - Math.pow(1 - k, 3)); if (k < 1) requestAnimationFrame(go); };"
               " requestAnimationFrame(go); })()")
    p.wait_for_timeout(1200)
    tap(p, p.locator(".tp-row", has_text="Iron Gallop").locator(".tp-go"), 400)
    p.wait_for_selector(".at-surface svg, .at-surface > div", timeout=30000)
    p.wait_for_function("!document.querySelector('.play.primary').disabled", timeout=30000)
    p.wait_for_timeout(1300)
    tap(p, p.locator(".phone-player .play"), 3000)


# Recorded interactions: name: (phone, start route or song, flow)
FLOWS = {
    "d_sections": (False, "song:gallop", flow_sections),
    "d_routine": (False, "#/", flow_routine),
    "d_notation": (False, "song:romance", flow_notation),
    "d_focus": (False, "song:gallop", flow_focus),
    "p_flow": (True, "#/", flow_phone),
    "d_libflow": (False, "#/library", flow_library),
    "d_histflow": (False, "#/history", flow_history),
    "p_libflow": (True, "#/library", flow_p_library),
    "p_sections": (True, "song:gallop", flow_p_sections),
    "p_routine": (True, "#/", flow_p_routine),
    "p_histflow": (True, "#/history", flow_p_history),
    "p_notation": (True, "song:romance", flow_p_notation),
    "p_focus": (True, "song:gallop", flow_p_focus),
}

# Still pictures: name: (phone, route, selector to wait for)
STILLS = {
    "d_today": (False, "#/", ".today-plan"),
    "d_library": (False, "#/library", "table.songs"),
    "d_history": (False, "#/history", ".history-bar"),
    "p_today": (True, "#/", ".today-plan"),
    "p_library": (True, "#/library", ".phone-list"),
    "p_history": (True, "#/history", ".history-bar"),
}


def context(browser, phone: bool, lang: str):
    ctx = browser.new_context(service_workers="block", **(PHONE if phone else DESKTOP))
    ctx.add_init_script(f"localStorage.setItem('riffgriff.theme','amp');localStorage.setItem('riffgriff.lang','{lang}');")
    # The ad shows the app, not the demo's "made-up data" bar or passing toasts.
    ctx.add_init_script(HIDE)
    return ctx


def still(browser, out: Path, lang: str, name: str) -> None:
    phone, route, sel = STILLS[name]
    ctx = context(browser, phone, lang)
    p = ctx.new_page()
    open_demo(p)
    p.goto(URL + route); p.wait_for_selector(sel); p.wait_for_timeout(1200)
    if not phone: p.mouse.move(1439, 899)
    (out / lang).mkdir(parents=True, exist_ok=True)
    p.screenshot(path=str(out / lang / f"{name}.png"), animations="disabled")
    ctx.close()
    print(name, lang)


def record(browser, out: Path, lang: str, name: str) -> None:
    flow = name in FLOWS
    if flow:
        phone, start, fn = FLOWS[name]
    else:
        phone, song, secs = SHOTS[name]
    ctx = context(browser, phone, lang)
    if flow: ctx.add_init_script(POINTER)
    p = ctx.new_page()
    open_demo(p)
    if flow:
        if start.startswith("song:"): open_song(p, start[5:])
        else: p.goto(URL + start); p.wait_for_timeout(1200)
        if not phone: p.mouse.move(700, 500)
        p._promo_log = [(time.time(), 700, 500)]
    else:
        open_song(p, song)
        full_song(p, phone)
    cdp = ctx.new_cdp_session(p)
    frames = []
    def on_frame(e):
        frames.append((e["metadata"]["timestamp"], e["data"]))
        try: cdp.send("Page.screencastFrameAck", {"sessionId": e["sessionId"]})
        except Exception: pass  # the page closed meanwhile
    cdp.on("Page.screencastFrame", on_frame)
    vw, vh = p.viewport_size["width"], p.viewport_size["height"]
    dpr = (PHONE if phone else DESKTOP)["device_scale_factor"]
    cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": int(vw * dpr), "maxHeight": int(vh * dpr)})
    p.wait_for_timeout(700)
    t0 = time.time()
    if flow:
        fn(p); meta = {}
        log = p._promo_log
    else:
        meta = play(p, secs, phone)
    p.wait_for_timeout(300)
    cdp.send("Page.stopScreencast")
    ctx.close()
    # Resample the variable-rate screencast to constant 30 fps.
    d = out / lang / name
    shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
    start, end = frames[0][0], frames[-1][0]
    n = int((end - start) * FPS)
    j = 0
    for i in range(n):
        t = start + i / FPS
        while j + 1 < len(frames) and frames[j + 1][0] <= t: j += 1
        (d / f"f{i:05d}.jpg").write_bytes(base64.b64decode(frames[j][1]))
    meta.update(frames=n, fps=FPS, width=int(vw * dpr), height=int(vh * dpr), song=None if flow else song,
                click=t0 - start, **({"bar2": meta["bar2"] - start} if "bar2" in meta else {}))
    if flow:  # pointer path in clip seconds and viewport fractions, for a camera that follows the action
        meta["pointer"] = [[round(t - start, 3), round(x / vw, 4), round(y / vh, 4)] for t, x, y in log]
    (d / "meta.json").write_text(json.dumps(meta, indent=1))
    print(name, lang, n, "frames", meta)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out", type=Path)
    ap.add_argument("--lang", default="de")
    ap.add_argument("--shot", action="append")
    a = ap.parse_args()
    with sync_playwright() as pw:
        exe = os.environ.get("CHROMIUM", "/usr/bin/chromium")
        b = pw.chromium.launch(executable_path=exe, args=["--autoplay-policy=no-user-gesture-required"])
        for s in a.shot or [*SHOTS, *FLOWS, *STILLS]:
            (still if s in STILLS else record)(b, a.out, a.lang, s)
        b.close()


if __name__ == "__main__":
    main()
