// Small chart components for the History dashboards. Marks follow the dataviz rules:
// one accent hue, thin marks, recessive grid, text in text colours, a tooltip per mark.
import type { ComponentChildren } from 'preact';
import { addDays, formatMinutes, minutesBySong, type Phase } from '../lib/history';
import { STATUS_LABEL, STATUSES, displayTitle, type Library, type Session, type Status } from '../lib/library';
import { songHref } from '../lib/store';

export function fmtDay(day: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', opts);
}

/** A clean axis maximum in minutes: multiples of 30 min, 1 h, 2 h or 4 h. */
export function niceMax(v: number): number {
  if (v <= 0) return 60;
  const step = v <= 120 ? 30 : v <= 300 ? 60 : v <= 600 ? 120 : 240;
  return Math.ceil(v / step) * step;
}

function minutesTick(t: number): string {
  if (t === 0) return '0';
  return t % 60 === 0 ? `${t / 60} h` : t > 60 ? `${(t / 60).toFixed(1)} h` : `${t}′`;
}

/** Column with a 4px rounded top and a square base. */
function colPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

const CHART_W = 780;

/** "30 Nov – 6 Dec": a week from its Monday to its Sunday. */
export function weekSpan(start: string): string {
  return `${fmtDay(start)} – ${fmtDay(addDays(start, 6))}`;
}

/** Minutes per week. The current week is solid, the rest lighter; the peak and the current week are labelled. */
export function WeeklyColumns({ weeks, height = 170 }: { weeks: { start: string; minutes: number }[]; height?: number }) {
  const padL = 40, padB = 22, padT = 18;
  const max = niceMax(Math.max(0, ...weeks.map((w) => w.minutes)));
  const band = (CHART_W - padL) / weeks.length;
  const bw = Math.min(24, band * 0.62);
  const y = (v: number) => padT + (height - padT - padB) * (1 - v / max);
  const last = weeks.length - 1;
  const peak = weeks.reduce((bi, w, i) => (w.minutes > weeks[bi].minutes ? i : bi), 0);
  const stride = Math.ceil(weeks.length / 7);
  return (
    <svg class="chart" viewBox={`0 0 ${CHART_W} ${height}`} role="img" aria-label="Practice minutes per week">
      {[0, max / 2, max].map((t) => (
        <g key={t}>
          <line class="grid" x1={padL} x2={CHART_W} y1={y(t)} y2={y(t)} />
          <text class="axis" x={padL - 8} y={y(t) + 4} text-anchor="end">
            {minutesTick(t)}
          </text>
        </g>
      ))}
      {weeks.map((w, i) => {
        const x = padL + i * band + (band - bw) / 2;
        const tip = `${i === last ? 'This week, ' : ''}${weekSpan(w.start)}: ${w.minutes ? formatMinutes(w.minutes) : 'no practice'}`;
        return (
          <g key={w.start} class="hit" tabIndex={0} aria-label={tip}>
            <rect x={padL + i * band} y={padT} width={band} height={height - padT - padB} fill="transparent" />
            <path class={`col ${i === last ? 'current' : ''}`} d={colPath(x, y(w.minutes), bw, y(0) - y(w.minutes))} />
            {(i === peak || i === last) && w.minutes > 0 && (
              <text class="val" x={x + bw / 2} y={y(w.minutes) - 5} text-anchor="middle">
                {w.minutes}′
              </text>
            )}
            {(last - i) % stride === 0 && (
              <text class="axis" x={i === last ? x + bw + 4 : x + bw / 2} y={height - 5} text-anchor={i === last ? 'end' : 'middle'}>
                {i === last ? 'This week' : fmtDay(w.start)}
              </text>
            )}
            <title>{tip}</title>
          </g>
        );
      })}
    </svg>
  );
}

/** Ranked bars: minutes per song in [from, to]; the tail folds into "other songs". */
export function SongMeters({ lib, from, to, limit = 7 }: { lib: Library; from: string; to: string; limit?: number }) {
  const rows = minutesBySong(lib.sessions, from, to);
  if (!rows.length) return <p class="muted">No practice in this period.</p>;
  const top = rows.slice(0, limit);
  const tail = rows.slice(limit);
  const rest = tail.reduce((s, r) => s + r.minutes, 0);
  const max = Math.max(1, ...top.map((r) => r.minutes), rest);
  return (
    <div class="meters">
      {top.map((r) => (
        <div class="meter-row" key={r.song}>
          <a class="meter-name" href={songHref(r.song)} title={displayTitle(r.song, lib.songs[r.song])}>
            {displayTitle(r.song, lib.songs[r.song])}
          </a>
          <div class="meter-track">
            <div class="meter-bar" style={{ width: `${(r.minutes / max) * 100}%` }} />
          </div>
          <span class="meter-val">{formatMinutes(r.minutes)}</span>
        </div>
      ))}
      {rest > 0 && (
        <div class="meter-row other">
          <span class="meter-name muted">
            {tail.length} other {tail.length === 1 ? 'song' : 'songs'}
          </span>
          <div class="meter-track">
            <div class="meter-bar" style={{ width: `${(rest / max) * 100}%` }} />
          </div>
          <span class="meter-val">{formatMinutes(rest)}</span>
        </div>
      )}
    </div>
  );
}

const SPLIT_ORDER: Status[] = ['mastered', 'learning', 'refresh', 'wishlist'];

/** Tall segmented bar: how the library splits by status. */
export function StatusSplit({ lib }: { lib: Library }) {
  const counts = SPLIT_ORDER.map((s) => ({ s, n: Object.values(lib.songs).filter((x) => x.status === s).length }));
  const total = counts.reduce((a, c) => a + c.n, 0);
  if (!total) return <p class="muted">No songs yet.</p>;
  return (
    <>
      <div class="seg tall" role="img" aria-label={counts.map((c) => `${STATUS_LABEL[c.s]}: ${c.n}`).join(', ')}>
        {counts.map((c) =>
          c.n ? (
            <div key={c.s} class={`seg-part status-${c.s}`} style={{ flexGrow: c.n }} title={`${STATUS_LABEL[c.s]}: ${c.n}`}>
              {c.n}
            </div>
          ) : null,
        )}
      </div>
      <StatusLegend statuses={SPLIT_ORDER} />
    </>
  );
}

export function StatusLegend({ statuses = [...STATUSES], children }: { statuses?: Status[]; children?: ComponentChildren }) {
  return (
    <div class="seg-legend">
      {statuses.map((s) => (
        <span key={s} class={`status-${s}`}>
          <i /> {STATUS_LABEL[s]}
        </span>
      ))}
      {children}
    </div>
  );
}

/** Percent position of `day` on a timeline running from `from` (0%) to `end` (100%). */
export type XScale = (day: string) => number;

/** One timeline track: status phases as soft bands, one tick per session. */
export function PhaseTrack({ phases, sessions, x, months }: { phases: Phase[]; sessions: Session[]; x: XScale; months: string[] }) {
  return (
    <div class="tl-track">
      {months.map((m) => (
        <span key={m} class="tl-month-line" style={{ left: `${x(m)}%` }} />
      ))}
      {phases.map((p) => (
        <span
          key={p.since}
          class={`tl-band status-${p.status}`}
          style={{ left: `${x(p.from)}%`, width: `${Math.max(0.4, x(p.to) - x(p.from))}%` }}
          title={`${STATUS_LABEL[p.status]} since ${fmtDay(p.since, { day: 'numeric', month: 'short', year: 'numeric' })}`}
        />
      ))}
      {sessions.map((s) => (
        <span
          key={s.date}
          class="tl-tick"
          style={{ left: `${x(s.date.slice(0, 10))}%` }}
          title={`${fmtDay(s.date.slice(0, 10))}: ${s.minutes} min${s.maxTempoPercent ? `, up to ${s.maxTempoPercent}%` : ''}`}
        />
      ))}
    </div>
  );
}

/**
 * Tempo per session on the same time axis as the timeline, with the target tempo as a reference
 * line: the highest tempo played back (thin line, hollow dots) and the highest tempo you confirmed
 * as clean (solid dots). Lines are SVG stretched to the box; dots and labels are HTML so they keep
 * their shape at any width.
 */
export function TempoTrack({ sessions, target, x }: { sessions: Session[]; target: number; x: XScale }) {
  const pts = sessions.map((s) => ({ d: s.date.slice(0, 10), v: s.maxTempoPercent, c: s.cleanTempoPercent ?? 0 }));
  const vals = pts.flatMap((p) => (p.c ? [p.v, p.c] : [p.v]));
  const lo = Math.max(0, Math.floor((Math.min(50, ...vals) - 10) / 10) * 10);
  const hi = Math.max(target + 10, ...vals.map((v) => v + 10));
  const y = (v: number) => ((hi - v) / (hi - lo)) * 100; // percent from the top
  const best = Math.max(0, ...pts.map((p) => p.c));
  const lastPt = pts[pts.length - 1];
  return (
    <div
      class="tempo-track"
      role="img"
      aria-label={`Tempo per session: played back and confirmed clean${best ? `, clean up to ${best}%` : ''}, target ${target}%`}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {[50, 100].filter((v) => v > lo && v < hi && v !== target).map((v) => (
          <line key={v} class="grid" x1={0} x2={100} y1={y(v)} y2={y(v)} vector-effect="non-scaling-stroke" />
        ))}
        <line class="target" x1={0} x2={100} y1={y(target)} y2={y(target)} vector-effect="non-scaling-stroke" />
        {pts.length > 1 && (
          <polyline class="line" points={pts.map((p) => `${x(p.d)},${y(p.v)}`).join(' ')} vector-effect="non-scaling-stroke" />
        )}
      </svg>
      {[50, 100].filter((v) => v > lo && v < hi && v !== target).map((v) => (
        <span key={v} class="tempo-tick" style={{ top: `${y(v)}%` }}>
          {v}%
        </span>
      ))}
      <span class="tempo-tick target-tick" style={{ top: `${y(target)}%` }}>
        target {target}%
      </span>
      {pts.map((p, i) => (
        <span
          key={sessions[i].date}
          class="tempo-dot played"
          style={{ left: `${x(p.d)}%`, top: `${y(p.v)}%` }}
          title={`${fmtDay(p.d)}: played back up to ${p.v}%`}
        />
      ))}
      {pts.map((p, i) =>
        p.c ? (
          <span
            key={`c${sessions[i].date}`}
            class="tempo-dot clean"
            style={{ left: `${x(p.d)}%`, top: `${y(p.c)}%` }}
            title={`${fmtDay(p.d)}: clean at ${p.c}%`}
          />
        ) : null,
      )}
      {lastPt && (
        <span class="tempo-val" style={{ left: `${x(lastPt.d)}%`, top: `${y(lastPt.c || lastPt.v)}%` }}>
          {lastPt.c ? `✓${lastPt.c}%` : `${lastPt.v}%`}
        </span>
      )}
    </div>
  );
}
