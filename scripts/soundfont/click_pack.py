"""Builds the metronome sounds (public/sounds/clicks.sf2) from GeneralUser GS's standard drum kit.

Only the drums in PALETTE (GM drum keys), stored as a melodic preset in bank CLICK_BANK, program 0, so
appending it never replaces a song's drum kit (alphaTab picks a whole preset by bank and program). The tab
player plays its clicks on a channel of their own with that bank (src/lib/tabclick.ts); the sheet music
metronome plays the same sounds as WAV files, rendered from this pack by click_wavs.mjs.

Usage: python3 scripts/soundfont/click_pack.py [path/to/GeneralUser-GS.sf2]
then:  node scripts/soundfont/click_wavs.mjs
The sounds are listed in click_palette.json (also read by click_wavs.mjs and src/lib/clickkit.ts).
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from guitar_packs import ROOT, pack, read_sf2, source  # noqa: E402

CLICK_BANK = 99
# GM drum key per sound; shared with click_wavs.mjs and src/lib/clickkit.ts.
PALETTE = json.loads((Path(__file__).parent / 'click_palette.json').read_text())


# Extra dB per sound so they all peak at about the same level (measured on the WAVs at velocity 127).
LEVEL_DB = {'hihat': 11, 'pedalhat': 20, 'click': 9, 'woodhi': 11, 'woodlo': 11, 'bell': 9, 'shaker': 14,
            'clap': 5, 'cowbell': 7, 'claves': 3, 'tambourine': 2}


def main():
    sf = read_sf2(source(sys.argv))
    data = pack(sf, 0, 0.0, bank=128, keys=set(PALETTE.values()), out=(CLICK_BANK, 0),
                comment=b'metronome drums of the standard kit',
                key_gain={PALETTE[k]: v for k, v in LEVEL_DB.items()})
    out = ROOT / 'public' / 'sounds' / 'clicks.sf2'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(data)
    print(f'{out.relative_to(ROOT)}  {len(data) / 1e3:.0f} KB')


if __name__ == '__main__':
    main()
