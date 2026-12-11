import { describe, expect, it } from 'vitest';
import * as alphaTab from '@coderline/alphatab';
import { roundTrip } from './edit';
import {
  orderText, playOrder, removeRepeat, repeatAt, repeats, setRepeat, setRepeatCount, toggleVolta, voltaRepeat, voltasOf,
} from './repeats';

/** `n` bars of one half note in 2/4; `extra` alphaTex bar prefixes by index. */
function score(n: number, extra: Record<number, string> = {}) {
  const bars = Array.from({ length: n }, (_, i) => `${extra[i] ?? ''} ${i}.1.2`);
  const tex = `.
\\track "Guitar"
\\staff {score}
\\tuning (E4 B3 G3 D3 A2 E2)
\\ts 2 4
${bars.join(' | ')}`;
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, new alphaTab.Settings());
  return roundTrip(importer.readScore()).score;
}
const fresh = (s: alphaTab.model.Score) => roundTrip(s).score;

describe('repeats', () => {
  it('reads repeats with voltas and plays them in order', () => {
    const s = score(6, { 1: '\\ro', 3: '\\ae (1) \\rc 2', 4: '\\ae (2)' });
    expect(repeats(s)).toEqual([{ from: 1, to: 3, count: 2, voltasTo: 4 }]);
    expect(repeatAt(s, 4)?.from).toBe(1);
    expect(repeatAt(s, 5)).toBeNull();
    expect(orderText(playOrder(s))).toBe('1–4, 2–3, 5–6');
  });

  it('sets a repeat on marked bars, survives the file, and refuses overlaps', () => {
    const s = score(6);
    expect(setRepeat(s, 1, 2)).toBe(true);
    const out = fresh(s);
    expect(repeats(out)).toEqual([{ from: 1, to: 2, count: 2, voltasTo: 2 }]);
    expect(orderText(playOrder(out))).toBe('1–3, 2–6');
    expect(setRepeat(out, 2, 4)).toBe(false);
    expect(setRepeat(out, 3, 4)).toBe(true);
    expect(repeats(out).map((r) => [r.from, r.to])).toEqual([[1, 2], [3, 4]]);
  });

  it('changes the count, sets voltas and removes it all', () => {
    const s = score(6);
    setRepeat(s, 0, 2, 3);
    const r = repeats(s)[0];
    expect(voltaRepeat(s, 2, 2)).toEqual(r);
    expect(voltaRepeat(s, 3, 3)).toEqual(r); // right after the repeat
    expect(voltaRepeat(s, 0, 0)).toBeNull(); // its first bar
    expect(voltaRepeat(s, 1, 1)).toBeNull(); // not at its end
    expect(voltaRepeat(s, 1, 2)).toEqual(r); // a first ending of two bars
    expect(voltaRepeat(s, 4, 4)).toBeNull(); // too far after it
    toggleVolta(s, 2, 2, 1);
    toggleVolta(s, 2, 2, 2);
    toggleVolta(s, 3, 3, 3);
    let out = fresh(s);
    expect(voltasOf(out, 2)).toEqual([1, 2]);
    expect(repeats(out)[0].voltasTo).toBe(3);
    expect(orderText(playOrder(out))).toBe('1–3, 1–3, 1–2, 4–6');
    setRepeatCount(out, repeats(out)[0], 2);
    expect(voltasOf(out, 3)).toEqual([]); // volta 3 went with the third time
    toggleVolta(out, 2, 2, 1); // off again
    expect(voltasOf(out, 2)).toEqual([2]);
    removeRepeat(out, repeats(out)[0]);
    out = fresh(out);
    expect(repeats(out)).toEqual([]);
    expect(voltasOf(out, 2)).toEqual([]);
    expect(out.masterBars[0].isRepeatStart).toBe(false);
  });
});
