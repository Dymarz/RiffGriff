import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DRUMS,
  GRID_VELOCITY,
  KITS,
  type OwnKit,
  PRESET_IDS,
  beatHits,
  gridFor,
  kitDrums,
  newOwnKit,
  normalizeKit,
  normalizeOwnKits,
  toggleStep,
  withGrid,
  withNoteValue,
  withRow,
  withoutMeter,
  withoutRow,
} from './clickkit';

const m34 = { n: 3, d: 4 } as const;
const m44 = { n: 4, d: 4 } as const;
const rock: OwnKit = {
  id: 'r',
  name: 'Rock',
  grids: { '4/4': { sub: 2, rows: ['hihat', 'snare', 'kick'], hits: { hihat: [0, 1, 2, 3, 4, 5, 6, 7], snare: [2, 6], kick: [0, 5] } } },
  last: '4/4',
};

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
  it('reads the choice: presets, existing own metronomes, else the hi-hat', () => {
    expect(normalizeKit('claves', [])).toBe('claves');
    expect(normalizeKit('own:r', [rock])).toBe('own:r');
    expect(normalizeKit('own:x', [rock])).toBe('hihat');
    expect(normalizeKit('cowbell', [])).toBe('hihat');
  });
  it('plays a preset by accent level', () => {
    expect(beatHits({ beat: 0, meter: m44, level: 3 }, 'woodblock', [])).toEqual([{ drum: 'woodhi', velocity: 127, at: 0 }]);
    expect(beatHits({ beat: 1, meter: m44, level: 2 }, 'woodblock', [])[0].drum).toBe('woodlo');
    expect(kitDrums('metronome', []).sort()).toEqual(['bell', 'click']);
  });
});

describe('own metronomes', () => {
  it('plays the grid: several drums at once, steps between the beats', () => {
    const one = beatHits({ beat: 0, meter: m44, level: 2 }, 'own:r', [rock]);
    expect(one).toEqual([
      { drum: 'hihat', velocity: GRID_VELOCITY.one, at: 0 },
      { drum: 'kick', velocity: GRID_VELOCITY.one, at: 0 },
      { drum: 'hihat', velocity: GRID_VELOCITY.between, at: 0.5 },
    ]);
    expect(beatHits({ beat: 2, meter: m44, level: 3 }, 'own:r', [rock]).map((h) => [h.drum, h.at])).toEqual([
      ['hihat', 0],
      ['hihat', 0.5],
      ['kick', 0.5],
    ]);
    expect(beatHits({ beat: 1, meter: m44, level: 'sub' }, 'own:r', [rock])).toEqual([]);
    expect(kitDrums('own:r', [rock]).sort()).toEqual(['hihat', 'kick', 'snare']);
  });
  it('builds other time signatures from the grid edited last: its first beat on the one, its second on the others', () => {
    const g = gridFor(rock, m34);
    expect(g.sub).toBe(2);
    expect(g.hits.kick).toEqual([0]);
    expect(g.hits.snare).toEqual([2, 4]); // the snare on two now on two and three
    expect(g.hits.hihat).toEqual([0, 1, 2, 3, 4, 5]);
    expect(gridFor({ ...rock, grids: {} }, m34).hits.kick).toEqual([0]);
  });
  it('edits a grid', () => {
    let g = gridFor(newOwnKit('n', 'New'), m44);
    g = toggleStep(g, 'kick', 2);
    expect(g.hits.kick).toEqual([0, 2]);
    g = withNoteValue(g, 4);
    expect(g.hits.kick).toEqual([0, 8]);
    g = toggleStep(g, 'kick', 3);
    expect(withNoteValue(g, 2).hits.kick).toEqual([0, 4]);
    g = withRow(g, 'clap');
    expect(g.rows).toEqual(['sticks', 'kick', 'clap']);
    expect(withoutRow(g, 'kick').hits.kick).toBeUndefined();
    const k = withGrid(newOwnKit('n', 'New'), m34, g);
    expect(k.last).toBe('3/4');
    expect(withoutMeter(k, m34).last).toBe('4/4');
  });
  it('drops broken stored metronomes and keeps at most five', () => {
    const list = normalizeOwnKits([
      { id: 'a', name: '  Waltz ', grids: { '3/4': { sub: 1, rows: ['kick', 'gong', 'kick'], hits: { kick: [0, 5, 1.5, 2] } }, '3/5': { sub: 1, rows: [] } }, last: '3/5' },
      { id: 'a', name: 'dup', grids: {} },
      { name: 'no id' },
      ...['b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id, grids: {} })),
    ]);
    expect(list.map((k) => k.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(list[0]).toEqual({ id: 'a', name: 'Waltz', grids: { '3/4': { sub: 1, rows: ['kick'], hits: { kick: [0, 2] } } } });
    expect(normalizeOwnKits('x')).toEqual([]);
  });
});
