import type { FileRef } from './sources/folder';
import * as alphaTab from '@coderline/alphatab';

export interface ScoreMeta {
  title: string; // '' if unknown; the UI then falls back to the file name
  artist?: string;
}

export async function readScoreMeta(file: FileRef): Promise<ScoreMeta> {
  try {
    const bytes = new Uint8Array(await (await file.getFile()).arrayBuffer());
    const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes);
    return { title: score.title.trim(), artist: score.artist.trim() || undefined };
  } catch (e) {
    console.warn(`Could not read metadata from ${file.name}`, e);
    return { title: '' };
  }
}
