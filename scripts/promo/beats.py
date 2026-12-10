"""Finds the beats of a music track for the promo videos (style c cuts on them).

    uv run --with librosa python scripts/promo/beats.py TRACK.mp3 OUT.json

Writes {"tempo": bpm, "beats": [seconds, ...]} and prints the loudness per 4 s, to pick a section.
"""
import json, sys
import numpy as np
import librosa

y, sr = librosa.load(sys.argv[1], sr=22050, mono=True)
tempo, beats = librosa.beat.beat_track(y=y, sr=sr, units="time")
rms = librosa.feature.rms(y=y)[0]
t = librosa.times_like(rms, sr=sr)
print(f"tempo {float(np.atleast_1d(tempo)[0]):.1f} bpm, {len(beats)} beats")
for s in range(0, int(t[-1]), 4):
    m = (t >= s) & (t < s + 4)
    print(f"{s:4d}s", "#" * int(rms[m].mean() * 150))
json.dump({"tempo": float(np.atleast_1d(tempo)[0]), "beats": [round(float(b), 4) for b in beats]}, open(sys.argv[2], "w"))
