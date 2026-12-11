import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TONE, findChunk, normalizeTones, tunePack } from './guitartone';

const pack = new Uint8Array(readFileSync('public/guitars/gu-25.sf2'));

/** Values of one generator in the pack's preset zones. */
function gens(data: Uint8Array, op: number): number[] {
  const { start, end } = findChunk(data, 'pgen')!;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const out: number[] = [];
  for (let o = start; o < end; o += 4) if (view.getUint16(o, true) === op) out.push(view.getInt16(o + 2, true));
  return out;
}

describe('tunePack', () => {
  it('returns an unchanged copy for the default', () => {
    const out = tunePack(pack, DEFAULT_TONE);
    expect(out).not.toBe(pack);
    expect(out).toEqual(pack);
  });
  it('adds the offsets to the preset generators and leaves the original alone', () => {
    const before = { att: gens(pack, 48), fc: gens(pack, 8), rel: gens(pack, 38) };
    expect(before.att.length).toBeGreaterThan(0);
    const out = tunePack(pack, { samples: 'new', volume: 3, brightness: -2, release: 1 });
    expect(gens(out, 48)).toEqual(before.att.map((v) => v - 30));
    expect(gens(out, 8)).toEqual(before.fc.map((v) => v - 800));
    expect(gens(out, 38)).toEqual(before.rel.map((v) => v + 400));
    expect(gens(pack, 48)).toEqual(before.att);
    expect(out.length).toBe(pack.length);
  });
});

describe('normalizeTones', () => {
  it('fills every guitar and clamps the values', () => {
    const t = normalizeTones({ 25: { samples: 'old', volume: 40, brightness: 3, release: -2.4 }, 99: {} });
    expect(Object.keys(t).map(Number)).toEqual([24, 25, 26, 27, 28, 29, 30, 31]);
    expect(t[25]).toEqual({ samples: 'old', volume: 12, brightness: 0, release: -2 });
    expect(t[24]).toEqual(DEFAULT_TONE);
  });
});
