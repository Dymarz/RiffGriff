import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type CustomKit, DRUMS, KITS, PRESET_IDS, hitFor, kitDrums, normalizeCustom, normalizeKit, patternFor, withBeat, withoutMeter } from './clickkit';

const m34 = { n: 3, d: 4 } as const;
const m44 = { n: 4, d: 4 } as const;
const m68 = { n: 6, d: 8 } as const;
const empty: CustomKit = { patterns: {} };

describe('click kits', () => {
  it('lists the same drums as the pack builder', () => {
    expect(JSON.parse(readFileSync('scripts/soundfont/click_palette.json', 'utf8'))).toEqual(DRUMS);
  });
  it('has a hit for every level of every preset, accented loudest', () => {
    for (const id of PRESET_IDS) {
      const k = KITS[id];
      expect(k[3].velocity).toBeGreaterThan(k[2].velocity);
      expect(k[2].velocity).toBeGreaterThan(k[1].velocity);
      expect(k[1].velocity).toBeGreaterThan(k.sub.velocity);
    }
  });
  it('reads the choice with the hi-hat as default', () => {
    expect(normalizeKit('claves')).toBe('claves');
    expect(normalizeKit('custom')).toBe('custom');
    expect(normalizeKit('cowbell')).toBe('hihat');
    expect(hitFor({ beat: 0, meter: m44, level: 3 }, 'woodblock').drum).toBe('woodhi');
    expect(hitFor({ beat: 1, meter: m44, level: 2 }, 'woodblock').drum).toBe('woodlo');
    expect(kitDrums('metronome').sort()).toEqual(['bell', 'click']);
  });
});

describe('own metronome', () => {
  it('starts with a kick on the one and sticks on the other beats, softer off the groups in x/8', () => {
    expect(patternFor(empty, m34).map((h) => h.drum)).toEqual(['kick', 'sticks', 'sticks']);
    expect(patternFor(empty, m68).map((h) => h.velocity)).toEqual([127, 80, 80, 100, 80, 80]);
  });
  it('plays a beat from its pattern, whatever the accent level', () => {
    const c = withBeat(empty, m34, 2, { drum: 'claves', velocity: 90 });
    expect(c.patterns['3/4'].map((h) => h.drum)).toEqual(['kick', 'sticks', 'claves']);
    expect(hitFor({ beat: 2, meter: m34, level: 3 }, 'custom', c)).toEqual({ drum: 'claves', velocity: 90 });
    expect(hitFor({ beat: 2, meter: m34, level: 'sub' }, 'custom', c).drum).toBe('claves');
    expect(kitDrums('custom', c).sort()).toEqual(['claves', 'kick', 'sticks']);
  });
  it('builds other time signatures from the pattern edited last', () => {
    let c = withBeat(empty, m34, 0, { drum: 'snare', velocity: 120 });
    c = withBeat(c, m34, 1, { drum: 'hihat', velocity: 90 });
    expect(patternFor(c, m44).map((h) => h.drum)).toEqual(['snare', 'hihat', 'hihat', 'hihat']);
    c = withoutMeter(c, m34);
    expect(c).toEqual({ patterns: {} });
    expect(patternFor(c, m44)[0].drum).toBe('kick');
  });
  it('drops broken stored patterns', () => {
    const c = normalizeCustom({
      patterns: { '3/4': [{ drum: 'kick', velocity: 300 }, { drum: 'sticks' }, { drum: 'sticks', velocity: 50 }], '4/4': [{ drum: 'kick' }], '3/5': [], '2/4': [{ drum: 'gong' }, { drum: 'kick' }] },
      last: '4/4',
    });
    expect(Object.keys(c.patterns)).toEqual(['3/4']);
    expect(c.patterns['3/4'].map((h) => h.velocity)).toEqual([127, 100, 50]);
    expect(c.last).toBeUndefined();
    expect(normalizeCustom('x')).toEqual({ patterns: {} });
  });
});
