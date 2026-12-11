"""Builds the guitar sound packs (public/guitars/gu-<program>.sf2) from GeneralUser GS.

One small SoundFont per General MIDI guitar (programs 24-31, bank 0): only that preset, its instruments
and samples. Two fixes for alphaTab's synthesizer, which ignores SoundFont modulators:
- GeneralUser darkens several guitars with a low-pass filter that a modulator opens with the velocity;
  without it the filter stays shut (the steel guitar sounded dull). We open it (initialFilterFc).
- Sound settings: every preset zone carries attenuation, filter cutoff and release generators. Preset
  generators add to the instrument's, so the app changes a pack's level, brightness and release per device
  by overwriting those values in the bytes before loading it (src/lib/guitartone.ts).
- Levels: each pack gets a preset attenuation so it sounds about as loud as Sonivox's guitar of the same
  program (alphaTab accepts negative attenuation as a boost). GAIN_DB was measured by rendering the same
  phrase (guitar tracks only, EBU R128) with both soundfonts; overdrive and distortion get +2 dB more.

Usage: python3 scripts/soundfont/guitar_packs.py [path/to/GeneralUser-GS.sf2]
Without a path it downloads GeneralUser GS 2.0.3 into scripts/soundfont/.cache/ (gitignored).
"""
import hashlib
import struct
import sys
import urllib.request
from pathlib import Path

SRC_URL = 'https://raw.githubusercontent.com/mrbumpy409/GeneralUser-GS/main/GeneralUser-GS.sf2'
SRC_SHA256 = '9575028c7a1f589f5770fccc8cff2734566af40cd26ed836944e9a5152688cfe'  # v2.0.3
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'guitars'
PROGRAMS = range(24, 32)
OPEN_FILTER = 13500  # cents, = no low-pass
# Boost per program in dB (see the docstring).
GAIN_DB = {24: 7.5, 25: 12.5, 26: 4.5, 27: 2.5, 28: -6.0, 29: 7.0, 30: 10.0, 31: 10.0}

GEN_INSTRUMENT, GEN_SAMPLE_ID, GEN_FILTER_FC, GEN_ATTENUATION, GEN_RELEASE, GEN_KEY_RANGE = 41, 53, 8, 48, 38, 43


def chunks(buf, off, end):
    while off < end:
        cid = bytes(buf[off:off + 4])
        size = struct.unpack_from('<I', buf, off + 4)[0]
        yield cid, off + 8, size
        off += 8 + size + (size & 1)


def read_sf2(data):
    parts = {}
    for cid, o, s in chunks(data, 12, len(data)):
        if cid == b'LIST':
            for c2, o2, s2 in chunks(data, o + 4, o + s):
                parts[c2.decode()] = data[o2:o2 + s2]
    def recs(name, fmt):
        b, n = parts[name], struct.calcsize(fmt)
        return [list(struct.unpack_from(fmt, b, i)) for i in range(0, len(b), n)]
    return {
        'smpl': parts['smpl'],
        'phdr': recs('phdr', '<20sHHHIII'), 'pbag': recs('pbag', '<HH'), 'pgen': recs('pgen', '<HH'),
        'inst': recs('inst', '<20sH'), 'ibag': recs('ibag', '<HH'), 'igen': recs('igen', '<HH'),
        'shdr': recs('shdr', '<20sIIIIIBbHH'),
    }


def zones(bags, gens, b0, b1):
    """Generator lists of the bags b0..b1-1."""
    return [[tuple(gens[g]) for g in range(bags[b][0], bags[b + 1][0])] for b in range(b0, b1)]


def chunk(cid, payload):
    pad = b'\0' if len(payload) & 1 else b''
    return cid + struct.pack('<I', len(payload)) + payload + pad


def lst(kind, payload):
    return chunk(b'LIST', kind + payload)


def key_range(z):
    """(lo, hi) of a zone's key range generator, else the full range."""
    for op, a in z:
        if op == GEN_KEY_RANGE:
            return a & 0xFF, a >> 8
    return 0, 127


def pack(sf, program, gain_db, bank=0, keys=None, out=None, comment=b'one preset, low-pass opened, level matched', key_gain=None):
    """One preset as a SoundFont of its own. keys: keep only zones that play one of these keys (drum kits).
    out: (bank, program) to store it as (default: as it was). key_gain: extra dB per key, for preset zones
    that play only that key (a drum each)."""
    phdr = sf['phdr']
    p = next(i for i, r in enumerate(phdr[:-1]) if r[1] == program and r[2] == bank)
    plays = lambda z: keys is None or any(key_range(z)[0] <= k <= key_range(z)[1] for k in keys)
    is_glob = lambda z: not any(op == GEN_INSTRUMENT for op, _ in z)
    pzones = [z for z in zones(sf['pbag'], sf['pgen'], phdr[p][3], phdr[p + 1][3]) if is_glob(z) or plays(z)]
    inst_ids = sorted({a for z in pzones for op, a in z if op == GEN_INSTRUMENT})
    inst_new = {old: i for i, old in enumerate(inst_ids)}
    izones = {i: [z for z in zones(sf['ibag'], sf['igen'], sf['inst'][i][1], sf['inst'][i + 1][1])
                  if plays(z) or not any(op == GEN_SAMPLE_ID for op, _ in z)] for i in inst_ids}
    sample_ids = set()
    for zl in izones.values():
        for z in zl:
            sample_ids |= {a for op, a in z if op == GEN_SAMPLE_ID}
    for s in list(sample_ids):  # stereo partners
        if sf['shdr'][s][8] & 6:
            sample_ids.add(sf['shdr'][s][7])
    sample_ids = sorted(sample_ids)
    sample_new = {old: i for i, old in enumerate(sample_ids)}

    # Samples: copied one after another, each followed by 46 zero points (SoundFont spec).
    smpl, shdr = bytearray(), []
    for s in sample_ids:
        name, start, end, ls, le, rate, key, corr, link, typ = sf['shdr'][s]
        pos = len(smpl) // 2
        smpl += sf['smpl'][start * 2:end * 2] + b'\0' * 92
        shdr.append([name, pos, pos + end - start, pos + ls - start, pos + le - start, rate, key, corr,
                     sample_new.get(link, 0), typ])
    shdr.append([b'EOS', 0, 0, 0, 0, 0, 0, 0, 0, 0])

    # Instruments: filters opened, sample ids renumbered, key_gain on the zones of its keys.
    signed = lambda v: struct.unpack('<h', struct.pack('<H', v))[0]
    def zone_gain(z):  # the keys' common gain, 0 if the zone plays keys with different gains
        lo, hi = key_range(z)
        gains = {(key_gain or {}).get(k, 0) for k in (keys or ()) if lo <= k <= hi}
        return gains.pop() if len(gains) == 1 else 0
    # Instruments under a one-key preset zone get the gain there instead (below), never twice.
    one_key = {a for z in pzones if key_range(z)[0] == key_range(z)[1] for op, a in z if op == GEN_INSTRUMENT}
    inst, ibag, igen = [], [], []
    for old in inst_ids:
        inst.append([sf['inst'][old][0], len(ibag)])
        iglob = next((signed(a) for z in izones[old][:1] if not any(op == GEN_SAMPLE_ID for op, _ in z)
                      for op, a in z if op == GEN_ATTENUATION), 0)
        for z in izones[old]:
            ibag.append([len(igen), 0])
            extra = round(-zone_gain(z) * 10) if old not in one_key and any(op == GEN_SAMPLE_ID for op, _ in z) else 0
            for op, a in z:
                if op == GEN_FILTER_FC:
                    a = OPEN_FILTER
                elif op == GEN_ATTENUATION and extra:
                    a = (signed(a) + extra) & 0xFFFF
                    extra = 0
                elif op == GEN_SAMPLE_ID:
                    a = sample_new[a]
                    if extra:  # none of its own: the global zone's plus extra, before the sample id (last)
                        igen.append([GEN_ATTENUATION, (iglob + extra) & 0xFFFF])
                igen.append([op, a])
    inst.append([b'EOI', len(ibag)])
    ibag.append([len(igen), 0])
    igen.append([0, 0])

    # The preset: the level goes into every zone that has an instrument, on top of its own attenuation or
    # else the global zone's (a zone's own value replaces the global one, it doesn't add to it).
    signed = lambda v: struct.unpack('<h', struct.pack('<H', v))[0]
    is_global = lambda z: not any(op == GEN_INSTRUMENT for op, _ in z)
    glob_of = lambda gen: next((a for op, a in pzones[0] if op == gen), 0) if pzones and is_global(pzones[0]) else 0
    glob = next((signed(a) for op, a in pzones[0] if op == GEN_ATTENUATION), 0) if pzones and is_global(pzones[0]) else 0
    pbag, pgen = [], []
    for z in pzones:
        lo, hi = key_range(z)
        delta = round(-(gain_db + ((key_gain or {}).get(lo, 0) if lo == hi else 0)) * 10)
        pbag.append([len(pgen), 0])
        own = next((signed(a) for op, a in z if op == GEN_ATTENUATION), None)
        for op, a in z:
            if op == GEN_ATTENUATION and not is_global(z):
                continue  # written again below, before the instrument
            if op in (GEN_FILTER_FC, GEN_RELEASE) and not is_global(z):
                continue  # written again below, before the instrument
            if op == GEN_INSTRUMENT:
                pgen.append([GEN_ATTENUATION, ((glob if own is None else own) + delta) & 0xFFFF])
                # Preset generators add to the instrument's: offsets the app changes per device (lib/guitartone.ts).
                for gen in (GEN_FILTER_FC, GEN_RELEASE):
                    pgen.append([gen, next((v for o, v in z if o == gen), glob_of(gen))])
                a = inst_new[a]
            pgen.append([op, a])
    out_bank, out_program = out or (bank, program)
    phdr_out = [[phdr[p][0], out_program, out_bank, 0, 0, 0, 0], [b'EOP', 0, 0, len(pbag), 0, 0, 0]]
    pbag.append([len(pgen), 0])
    pgen.append([0, 0])

    def pk(fmt, rows):
        return b''.join(struct.pack(fmt, *r) for r in rows)
    terminal_mod = b'\0' * 10
    info = lst(b'INFO', chunk(b'ifil', struct.pack('<HH', 2, 1)) + chunk(b'isng', b'EMU8000\0')
               + chunk(b'INAM', f'GeneralUser GS 2.0.3: {phdr[p][0].split(b"\0")[0].decode()}\0'.encode())
               + chunk(b'ICOP', b'S. Christian Collins, GeneralUser GS License v2.0\0')
               + chunk(b'ICMT', b'Cut for Riff n Griff: ' + comment + b'.\0'))
    sdta = lst(b'sdta', chunk(b'smpl', bytes(smpl)))
    pdta = lst(b'pdta', chunk(b'phdr', pk('<20sHHHIII', phdr_out)) + chunk(b'pbag', pk('<HH', pbag))
               + chunk(b'pmod', terminal_mod) + chunk(b'pgen', pk('<HH', pgen))
               + chunk(b'inst', pk('<20sH', inst)) + chunk(b'ibag', pk('<HH', ibag))
               + chunk(b'imod', terminal_mod) + chunk(b'igen', pk('<HH', igen))
               + chunk(b'shdr', pk('<20sIIIIIBbHH', shdr)))
    body = b'sfbk' + info + sdta + pdta
    return b'RIFF' + struct.pack('<I', len(body)) + body


def source(argv):
    if len(argv) > 1:
        return Path(argv[1]).read_bytes()
    cache = Path(__file__).parent / '.cache' / 'GeneralUser-GS.sf2'
    if not cache.exists():
        cache.parent.mkdir(exist_ok=True)
        print('downloading', SRC_URL)
        urllib.request.urlretrieve(SRC_URL, cache)
    data = cache.read_bytes()
    if SRC_SHA256 and hashlib.sha256(data).hexdigest() != SRC_SHA256:
        sys.exit(f'{cache}: unexpected checksum (a new GeneralUser version?). Check it, then update SRC_SHA256.')
    return data


def main():
    sf = read_sf2(source(sys.argv))
    OUT.mkdir(parents=True, exist_ok=True)
    for prog in PROGRAMS:
        data = pack(sf, prog, GAIN_DB[prog])
        (OUT / f'gu-{prog}.sf2').write_bytes(data)
        print(f'gu-{prog}.sf2  {len(data) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
