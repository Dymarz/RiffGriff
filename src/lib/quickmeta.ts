// Title and artist of a Guitar Pro file without parsing the whole score, which is 20 times faster: they are at
// the start of a GP3–GP5 file and near the start of the score.gpif in a GP7/GP8 file (a zip). Returns null where this
// doesn't work (GP6's own container, anything unusual): meta.ts then lets alphaTab read the file.
import type { ScoreMeta } from './meta';

export async function quickScoreMeta(bytes: Uint8Array<ArrayBuffer>): Promise<ScoreMeta | null> {
  try {
    return oldHeader(bytes) ?? (await fromZip(bytes));
  } catch {
    return null; // cut off or damaged
  }
}

const meta = (title: string, artist: string): ScoreMeta => ({ title: title.trim(), artist: artist.trim() || undefined });

/** UTF-8, or the Windows encoding older Guitar Pro versions wrote. */
function decode(b: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
}

/** GP3–GP5: a 31 byte version field, then title, subtitle, artist, each after a 4 byte size and its length in one byte. */
function oldHeader(bytes: Uint8Array): ScoreMeta | null {
  const version = new TextDecoder('windows-1252').decode(bytes.subarray(1, 31));
  if (!/^FICHIER GUITAR PRO v[345]\./.test(version)) return null;
  let at = 31;
  const next = () => {
    const from = at + 5;
    const to = from + bytes[at + 4];
    if (!(to <= bytes.length)) throw new Error('cut off');
    at = to;
    return decode(bytes.subarray(from, to));
  };
  const title = next();
  next(); // subtitle
  return meta(title, next());
}

const LOCAL_ENTRY = 0x04034b50;
const DIRECTORY_ENTRY = 0x02014b50;
const DIRECTORY_END = 0x06054b50;

async function fromZip(bytes: Uint8Array<ArrayBuffer>): Promise<ScoreMeta | null> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.getUint32(0, true) !== LOCAL_ENTRY) return null;
  // The directory at the end knows every entry's place and size; its end record is followed by a comment at most.
  let end = bytes.length - 22;
  while (v.getUint32(end, true) !== DIRECTORY_END) end--; // throws before the start
  let at = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    if (v.getUint32(at, true) !== DIRECTORY_ENTRY) return null;
    const nameLength = v.getUint16(at + 28, true);
    const name = decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name.split('/').pop() === 'score.gpif') {
      const method = v.getUint16(at + 10, true);
      const size = v.getUint32(at + 20, true);
      const local = v.getUint32(at + 42, true);
      const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const data = new Blob([bytes.subarray(from, from + size)]).stream();
      if (method === 0) return fromXml(data);
      return method === 8 ? fromXml(data.pipeThrough(new DecompressionStream('deflate-raw'))) : null;
    }
    at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return null;
}

/** Reads only as far as the end of the <Score> element, which holds the texts about the piece. */
async function fromXml(data: ReadableStream<Uint8Array>): Promise<ScoreMeta | null> {
  const reader = data.getReader();
  const decoder = new TextDecoder();
  let xml = '';
  while (!xml.includes('</Score>')) {
    const { done, value } = await reader.read();
    if (done) return null;
    xml += decoder.decode(value, { stream: true });
  }
  void reader.cancel().catch(() => {});
  const score = /<Score>([\s\S]*?)<\/Score>/.exec(xml)?.[1];
  if (score === undefined) return null;
  const title = element(score, 'Title');
  const artist = element(score, 'Artist');
  return title === null || artist === null ? null : meta(title, artist);
}

/** The text of an element: '' if it is missing, null if it isn't one CDATA section or plain text. */
function element(xml: string, name: string): string | null {
  const found = new RegExp(`<${name}>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<&]*))\\s*</${name}>`).exec(xml);
  if (found) return found[1] ?? found[2];
  return new RegExp(`<${name}[\\s>]`).test(xml) ? null : '';
}
