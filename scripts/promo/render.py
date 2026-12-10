"""Renders a promo clip from stage.html and the footage of capture.py, with the demo song as music.

    uv run --with playwright python scripts/promo/render.py FOOTDIR OUT.mp4 --style a|b --fmt wide|tall [--lang de|en]
    uv run --with playwright python scripts/promo/render.py FOOTDIR OUT.mp4 --style c|d|e --music TRACK.mp3 --beats BEATS.json --start SEC
        [--hook ask|show]   (style e: the ~60 s tour ad, made for --fmt tall first)

FOOTDIR is capture.py's output folder. Styles a and b: the music is the style's demo song, rendered by
render_audio.mjs from the bar where the capture started playing, so the cursor in the footage and the music line up.
Styles c and d: an external track (e.g. from Pixabay; never commit it), cut on its beats (beats.py) from --start (s): pick a
beat so that the track's big entry falls on the 12th beat after it (stage.html, renderC / renderD).
"""
import argparse, json, os, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
FPS = 30
# style: (song file, start bar = the demo loop's start, shots used)
STYLES = {
    "a": ("Classical/Romance.gp", 5, ["d_romance", "p_romance"]),
    "b": ("Metal/Iron Gallop.gp", 5, ["d_gallop", "p_gallop"]),
    "c": ("Metal/Iron Gallop.gp", 5, ["d_gallop", "p_gallop"]),  # footage only; music from --music
    "d": ("Metal/Iron Gallop.gp", 5, ["d_gallop", "p_gallop", "d_libflow", "d_sections", "d_routine", "d_histflow", "p_flow",
          "p_libflow", "p_sections", "p_routine", "p_histflow"]),
    "e": ("Metal/Iron Gallop.gp", 5, ["p_gallop", "p_sections", "p_notation", "p_focus", "p_routine", "p_histflow", "p_libflow",
          "d_sections"]),
    "e-wide": ("Metal/Iron Gallop.gp", 5, ["d_gallop", "d_sections", "d_notation", "d_focus", "d_routine", "d_histflow", "d_libflow",
               "p_flow"]),
}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("foot", type=Path)
    ap.add_argument("out", type=Path)
    ap.add_argument("--style", default="a", choices=["a", "b", "c", "d", "e"])
    ap.add_argument("--fmt", default="wide", choices=["wide", "tall"])
    ap.add_argument("--lang", default="de")
    ap.add_argument("--music", type=Path, help="style c: the track")
    ap.add_argument("--beats", type=Path, help="style c: beats.py output for the track")
    ap.add_argument("--start", type=float, default=0, help="style c: where in the track the clip starts (s)")
    ap.add_argument("--stills", help="only write PNGs of these clip times (s, comma-separated) next to OUT, to check a layout")
    ap.add_argument("--hook", default="ask", choices=["ask", "show"], help="style e: how it opens")
    a = ap.parse_args()
    if a.style in ("c", "d", "e") and not (a.music and a.beats): ap.error("styles c, d and e need --music and --beats")
    song, bar, shots = STYLES["e-wide" if a.style == "e" and a.fmt == "wide" else a.style]
    foot = (a.foot / a.lang).resolve()
    tmp = Path(tempfile.mkdtemp(prefix="promo-"))

    wav = tmp / "music.wav"
    info = json.loads(subprocess.check_output(
        ["node", str(HERE / "render_audio.mjs"), str(ROOT / "public/demo" / song), str(wav), str(bar), "20"], cwd=ROOT))
    meta = {}
    for s in shots:
        m = json.loads((foot / s / "meta.json").read_text())
        m["barSeconds"] = info["barSeconds"]
        meta[s] = m

    w, h = (1920, 1080) if a.fmt == "wide" else (1080, 1920)
    video = tmp / "video.mp4"
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"),
                               args=["--allow-file-access-from-files"])
        p = b.new_page(viewport={"width": w, "height": h})
        beats = [round(x - a.start, 4) for x in json.loads(a.beats.read_text())["beats"] if x >= a.start - 0.02] if a.beats else []
        p.add_init_script(f"window.META = {json.dumps(meta)}; window.FOOT = {json.dumps(foot.as_uri())}; window.BEATS = {json.dumps(beats)};")
        p.goto((HERE / "stage.html").as_uri() + f"?style={a.style}&fmt={a.fmt}&lang={a.lang}&hook={a.hook}")
        p.evaluate("render(0)")
        dur = p.evaluate("DUR")
        if a.stills:
            for x in a.stills.split(","):
                p.evaluate("t => render(t)", float(x))
                p.screenshot(path=str(a.out.with_name(f"{a.out.stem}-{float(x):05.1f}.png")))
            print("duration", dur); b.close(); return
        n = int(dur * FPS)
        enc = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", str(FPS),
                                "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", str(video)],
                               stdin=subprocess.PIPE)
        for i in range(n):
            p.evaluate("t => render(t)", i / FPS)
            enc.stdin.write(p.screenshot(type="jpeg", quality=95))
            if i % 60 == 0: print(f"  {a.style}/{a.fmt}/{a.lang} {i}/{n}", flush=True)
        enc.stdin.close(); enc.wait()
        b.close()

    a.out.parent.mkdir(parents=True, exist_ok=True)
    music = ["-ss", str(a.start), "-i", str(a.music)] if a.music else ["-i", str(wav)]
    subprocess.check_call([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(video), *music,
        "-filter_complex", f"[1]atrim=0:{dur},afade=t=in:d=0.05,afade=t=out:st={dur - 1.2}:d=1.2,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100[a]",
        "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", str(a.out)])
    print("wrote", a.out)


if __name__ == "__main__":
    main()
