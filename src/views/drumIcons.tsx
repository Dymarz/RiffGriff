// Line icons for the metronome's drums and note values (own metronome designer, MetronomeDesigner.tsx).
import type { JSX } from 'preact';
import type { Drum, NoteValue } from '../lib/clickkit';

const STROKE = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;

const DRUM_PATHS: Record<Drum, JSX.Element> = {
  kick: (
    <>
      <circle cx="12" cy="11" r="7.5" />
      <circle cx="12" cy="11" r="2.5" />
      <path d="M6 17l-2 4M18 17l2 4" />
    </>
  ),
  snare: (
    <>
      <ellipse cx="12" cy="8" rx="8" ry="2.6" />
      <path d="M4 8v7c0 1.5 3.6 2.6 8 2.6s8-1.1 8-2.6V8M7 11.5v4M12 11.5v5M17 11.5v4" />
    </>
  ),
  sidestick: (
    <>
      <ellipse cx="12" cy="12" rx="8" ry="2.6" />
      <path d="M4 12v5c0 1.5 3.6 2.6 8 2.6s8-1.1 8-2.6v-5M3 9l16-6" />
    </>
  ),
  clap: (
    <path d="M8 20c-2-1-3.5-3.5-3-6l1.2-6.5a1.2 1.2 0 0 1 2.3.4L8 12M8.5 12l2.4-7.5a1.2 1.2 0 0 1 2.3.6L12 11M12 11l2.6-5.3a1.2 1.2 0 0 1 2.1 1.1L14.5 12l3-2.5a1.2 1.2 0 0 1 1.5 1.8L14 16c-1.5 2.5-3.5 4.5-6 4M18 3l1-1.5M20.5 5.5L22 5" />
  ),
  hihat: <path d="M3 8.5h18M8 8.5l4-2 4 2M3 11.5h18M8 11.5l4 1.6 4-1.6M12 13v8" />,
  pedalhat: <path d="M4 6h16M8 6l4-2 4 2M4 8.5h16M12 9v8M7 21l10-3" />,
  sticks: (
    <>
      <path d="M5 20L17 5M19 20L7 5" />
      <circle cx="17.5" cy="4.5" r="1.2" />
      <circle cx="6.5" cy="4.5" r="1.2" />
    </>
  ),
  claves: (
    <>
      <rect x="3" y="9" width="12" height="3.4" rx="1.7" transform="rotate(-20 9 10.7)" />
      <rect x="9" y="12.5" width="12" height="3.4" rx="1.7" transform="rotate(20 15 14.2)" />
    </>
  ),
  woodhi: (
    <>
      <rect x="3" y="9" width="14" height="9" rx="2" />
      <path d="M6 13.5h8M20 12V4M17.5 6.5L20 4l2.5 2.5" />
    </>
  ),
  woodlo: (
    <>
      <rect x="3" y="7" width="14" height="9" rx="2" />
      <path d="M6 11.5h8M20 12v8M17.5 17.5L20 20l2.5-2.5" />
    </>
  ),
  click: (
    <>
      <path d="M8 21h8l-2.5-17h-3zM12 17l4-9" />
      <circle cx="15" cy="10.2" r="1" />
    </>
  ),
  bell: <path d="M6 17c1-1.5 1-3.5 1-6a5 5 0 0 1 10 0c0 2.5 0 4.5 1 6zM4.5 17h15M10.5 20a1.6 1.6 0 0 0 3 0M12 4V2.5" />,
  cowbell: <path d="M8 5h8l3 14H5zM10 5V3h4v2M9 14h6" />,
  tambourine: (
    <>
      <circle cx="12" cy="12" r="7" />
      {[
        [12, 5],
        [18.1, 15.5],
        [5.9, 15.5],
        [18.1, 8.5],
        [5.9, 8.5],
        [12, 19],
      ].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.4" />
      ))}
    </>
  ),
  shaker: (
    <>
      <ellipse cx="12" cy="10" rx="5" ry="6.5" />
      <path d="M12 16.5V21" />
      <circle cx="10.5" cy="8.5" r=".7" />
      <circle cx="13.5" cy="11" r=".7" />
      <circle cx="11" cy="12.5" r=".7" />
      <circle cx="13" cy="7.5" r=".7" />
    </>
  ),
};

export function DrumIcon({ drum, size = 20 }: { drum: Drum; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...STROKE}>
      {DRUM_PATHS[drum]}
    </svg>
  );
}

const Head = ({ x, y }: { x: number; y: number }) => <ellipse cx={x} cy={y} rx="2.6" ry="1.9" transform={`rotate(-20 ${x} ${y})`} fill="currentColor" stroke="none" />;

/** A quarter, two eighths, a triplet or four sixteenths, beamed. */
export function NoteValueIcon({ value }: { value: NoteValue }) {
  const heads = { 1: [10], 2: [6, 17], 3: [5, 13, 21], 4: [4, 11, 18, 25] }[value];
  const width = { 1: 26, 2: 26, 3: 30, 4: 34 }[value];
  const top = value === 3 ? 8 : value === 1 ? 5 : 6;
  const stems = heads.map((x) => x + 2.4);
  return (
    <svg width={width} height="26" viewBox={`0 0 ${width} 26`} aria-hidden="true" {...STROKE}>
      {heads.map((x) => (
        <Head key={x} x={x} y={20} />
      ))}
      <path d={stems.map((x) => `M${x} 19.2V${top}`).join('')} />
      {value > 1 && <path d={`M${stems[0]} ${top}H${stems[stems.length - 1]}`} stroke-width="2.6" />}
      {value === 4 && <path d={`M${stems[0]} ${top + 4}H${stems[stems.length - 1]}`} stroke-width="2.4" />}
      {value === 3 && (
        <text x={stems[1]} y="5" font-size="7" text-anchor="middle" fill="currentColor" stroke="none" font-weight="600">
          3
        </text>
      )}
    </svg>
  );
}
