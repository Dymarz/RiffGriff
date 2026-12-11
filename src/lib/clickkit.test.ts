import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DRUMS, KITS, KIT_IDS, hitFor, kitDrums, normalizeKit } from './clickkit';

describe('click kits', () => {
  it('lists the same drums as the pack builder', () => {
    expect(JSON.parse(readFileSync('scripts/soundfont/click_palette.json', 'utf8'))).toEqual(DRUMS);
  });
  it('has a hit for every level of every kit, accented loudest', () => {
    for (const id of KIT_IDS) {
      const k = KITS[id];
      expect(k[3].velocity).toBeGreaterThan(k[2].velocity);
      expect(k[2].velocity).toBeGreaterThan(k[1].velocity);
      expect(k[1].velocity).toBeGreaterThan(k.sub.velocity);
    }
  });
  it('reads the choice with the hi-hat as default', () => {
    expect(normalizeKit('claves')).toBe('claves');
    expect(normalizeKit('cowbell')).toBe('hihat');
    expect(hitFor(3, 'woodblock').drum).toBe('woodhi');
    expect(hitFor(2, 'woodblock').drum).toBe('woodlo');
    expect(kitDrums('metronome').sort()).toEqual(['bell', 'click']);
  });
});
