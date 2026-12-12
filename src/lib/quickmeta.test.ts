import { readFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { quickScoreMeta } from './quickmeta';

/** The start of a GP3–GP5 file: version, title, subtitle, artist (latin-1 bytes). */
function oldFile(version: string, ...texts: string[]): Uint8Array<ArrayBuffer> {
  const latin = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const out = [version.length, ...latin(version.padEnd(30, '\0'))];
  for (const s of texts) out.push(s.length + 1, 0, 0, 0, s.length, ...latin(s));
  return new Uint8Array(out);
}

function gp7(title: string, artist: string): Uint8Array<ArrayBuffer> {
  const score = alphaTab.importer.ScoreLoader.loadAlphaTex('C4.4');
  score.title = title;
  score.artist = artist;
  return new Uint8Array(new alphaTab.exporter.Gp7Exporter().export(score));
}

describe('quickScoreMeta', () => {
  it('reads what alphaTab reads from the demo files', async () => {
    const index = JSON.parse(readFileSync('public/demo/index.json', 'utf8')) as { files: string[] };
    const tabs = index.files.filter((n) => n.endsWith('.gp'));
    expect(tabs.length).toBeGreaterThan(5);
    for (const n of tabs) {
      const bytes = new Uint8Array(readFileSync(`public/demo/${n}`));
      const full = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes);
      expect(await quickScoreMeta(bytes), n).toEqual({ title: full.title.trim(), artist: full.artist.trim() || undefined });
    }
  });

  it('keeps special characters, and an empty title or artist', async () => {
    expect(await quickScoreMeta(gp7('Größe & <Wahn>', 'Motörhead'))).toEqual({ title: 'Größe & <Wahn>', artist: 'Motörhead' });
    expect(await quickScoreMeta(gp7('', ''))).toEqual({ title: '', artist: undefined });
  });

  it('reads the header of GP3 to GP5 files, also with umlauts in the old encoding', async () => {
    for (const v of ['v3.00', 'v4.06', 'v5.10'])
      expect(await quickScoreMeta(oldFile(`FICHIER GUITAR PRO ${v}`, 'Für Elise', 'Sub', 'Beethoven'))).toEqual({ title: 'Für Elise', artist: 'Beethoven' });
  });

  it('gives up on anything else, so alphaTab reads it', async () => {
    expect(await quickScoreMeta(new Uint8Array())).toBeNull();
    expect(await quickScoreMeta(new TextEncoder().encode('BCFZ and more than thirty-one bytes of data'))).toBeNull();
    expect(await quickScoreMeta(oldFile('FICHIER GUITAR PRO v5.10', 'Title only'))).toBeNull();
    expect(await quickScoreMeta(gp7('A', 'B').slice(0, 900))).toBeNull();
  });
});
