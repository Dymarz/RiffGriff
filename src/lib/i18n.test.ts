import { afterEach, describe, expect, it } from 'vitest';
import { detectLang, lang, normalizeLang } from './i18n';
import { en } from '../i18n/en';
import { de } from '../i18n/de';
import { formatLoop, formatRelativeDay, statusLabel } from './library';
import { defaultGoalLabel } from './plan';
import { barsLabel } from './sections';

afterEach(() => {
  lang.value = 'en';
});

describe('detectLang', () => {
  it('picks German for German browsers', () => {
    expect(detectLang(['de-DE', 'en-US'])).toBe('de');
    expect(detectLang(['de-AT'])).toBe('de');
    expect(detectLang(['DE'])).toBe('de');
  });
  it('follows the first supported language in the browser order', () => {
    expect(detectLang(['en-GB', 'de-DE'])).toBe('en');
    expect(detectLang(['fr-FR', 'de-CH', 'en'])).toBe('de');
  });
  it('falls back to English', () => {
    expect(detectLang(['fr-FR', 'es'])).toBe('en');
    expect(detectLang([])).toBe('en');
  });
});

describe('normalizeLang', () => {
  it('accepts only known languages', () => {
    expect(normalizeLang('de')).toBe('de');
    expect(normalizeLang('en')).toBe('en');
    expect(normalizeLang('fr')).toBeNull();
    expect(normalizeLang(null)).toBeNull();
  });
});

describe('German texts', () => {
  it('has lists of the same length as English', () => {
    expect(de.history.weekdays).toHaveLength(en.history.weekdays.length);
    expect(de.info.tour.map((s) => s.shot)).toEqual(en.info.tour.map((s) => s.shot));
    expect(de.info.pillars.map((p) => [p.icon, p.points.length])).toEqual(en.info.pillars.map((p) => [p.icon, p.points.length]));
    expect(de.info.compare).toHaveLength(en.info.compare.length);
    expect(de.guide.steps).toHaveLength(en.guide.steps.length);
    expect(de.guide.groups.map((g) => g.questions.length)).toEqual(en.guide.groups.map((g) => g.questions.length));
    expect(de.guide.keys.map(([k]) => k.length)).toEqual(en.guide.keys.map(([k]) => k.length));
    expect(de.info.licenses).toHaveLength(en.info.licenses.length);
  });

  it('switches what the library logic returns', () => {
    lang.value = 'de';
    expect(statusLabel('mastered')).toBe('Sitzt');
    expect(statusLabel('wishlist')).toBe('Merkliste');
    expect(barsLabel({ fromBar: 0, toBar: 3 })).toBe('Takte 1–4');
    expect(formatLoop({ trackIndex: 0, loop: null, tempoPercent: 80 })).toBe('Ganzer Song · 80%');
    expect(formatRelativeDay(null)).toBe('nie');
    expect(defaultGoalLabel({ kind: 'songs', tag: 'Klassik', count: 2 })).toBe('Klassik: 2 Songs');
    expect(defaultGoalLabel({ kind: 'sections', count: 1, match: 'Solo' })).toBe('1× Solo');
    lang.value = 'en';
    expect(statusLabel('mastered')).toBe('Mastered');
  });
});
