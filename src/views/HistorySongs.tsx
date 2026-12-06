// History › Songs: one timeline row per song (status phases and sessions); a click
// opens the song's tempo progress and section status below its row.
import { signal } from '@preact/signals';
import {
  STALE_DAYS,
  addDays,
  daysBetween,
  formatMinutes,
  isStale,
  minutesByDay,
  statusPhases,
  songRows,
  weekStart,
  weeklyTotals,
  type SongRow,
} from '../lib/history';
import { displayTitle, isSheetFile, type Library } from '../lib/library';
import { masteredCount } from '../lib/sections';
import { existingPaths, songHref } from '../lib/store';
import { PhaseTrack, StatusLegend, TempoTrack, fmtDay, niceMax, type XScale } from './charts';
import { StatusBadge } from './common';

const openRow = signal<string | null>(null);

export function HistorySongs({ lib, from, todayKey, weeks }: { lib: Library; from: string; todayKey: string; weeks: number }) {
  const rows = songRows(lib, from, todayKey, existingPaths.value);
  if (!rows.length) {
    return (
      <div class="empty">
        <p>No songs to show for this period.</p>
        <p>Songs appear here once you practice them or set them to Learning.</p>
      </div>
    );
  }
  const end = addDays(weekStart(todayKey), 7);
  const span = daysBetween(from, end);
  const x: XScale = (day) => Math.min(100, Math.max(0, (daysBetween(from, day) / span) * 100));
  const months: string[] = [];
  for (let d = addDays(from, 1); d < end; d = addDays(d, 1)) if (d.endsWith('-01')) months.push(d);
  // With only a few weeks there are no month starts to mark; show week starts instead.
  const marks = months.length >= 2 ? months : Array.from({ length: weeks }, (_, i) => addDays(from, 7 * i)).slice(1);
  const markFmt: Intl.DateTimeFormatOptions = months.length >= 2 ? { month: 'short' } : { day: 'numeric', month: 'short' };

  const weekly = weeklyTotals(minutesByDay(lib.sessions), todayKey, weeks);
  const max = niceMax(Math.max(0, ...weekly.map((w) => w.minutes)));
  const peak = Math.max(0, ...weekly.map((w) => w.minutes));
  // Steps: each week is one level across its seven days, so a week's minutes never seem to fall on its Monday.
  const strip = weekly.flatMap((w) => {
    const y = 100 - (w.minutes / max) * 92;
    return [`${x(w.start)},${y}`, `${x(addDays(w.start, 7))},${y}`];
  });

  return (
    <section class="card timeline-card">
      <div class="card-head">
        <h2>Songs over time</h2>
        <StatusLegend statuses={['learning', 'refresh', 'mastered', 'wishlist']}>
          <span>
            <b class="tick-key" /> Session
          </span>
        </StatusLegend>
      </div>

      <div class="tl-grid">
        <div class="tl-line tl-axis" aria-hidden="true">
          <span />
          <div class="tl-marks">
            {marks.map((m) => (
              <span key={m} style={{ left: `${x(m)}%` }}>
                {fmtDay(m, markFmt)}
              </span>
            ))}
          </div>
          <span class="num">Min</span>
          <span>Last</span>
        </div>

        <div class="tl-line tl-strip">
          <span class="muted small">Minutes per week</span>
          <div class="tl-strip-plot" role="img" aria-label={`Minutes per week, peak ${peak} min`}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <polygon class="area" points={`${x(weekly[0].start)},100 ${strip.join(' ')} ${x(end)},100`} />
              <polyline class="line" points={strip.join(' ')} vector-effect="non-scaling-stroke" />
            </svg>
          </div>
          <span class="num small muted">{peak}′</span>
          <span class="muted small">peak</span>
        </div>

        {rows.map((r) => (
          <SongLine key={r.path} lib={lib} row={r} from={from} todayKey={todayKey} x={x} marks={marks} />
        ))}
      </div>
      <p class="muted small tl-note">
        <WarnIcon /> Learning or needs refresh, but not practiced for more than {STALE_DAYS} days. Click a song to see its
        tempo and sections.
      </p>
    </section>
  );
}

function SongLine({ lib, row, from, todayKey, x, marks }: { lib: Library; row: SongRow; from: string; todayKey: string; x: XScale; marks: string[] }) {
  const song = lib.songs[row.path];
  const open = openRow.value === row.path;
  const idle = row.lastPracticed ? daysBetween(row.lastPracticed, todayKey) : null;
  const stale = isStale(song.status, row.lastPracticed, todayKey);
  const title = displayTitle(row.path, song);
  return (
    <>
      <button
        class={`tl-line tl-row ${open ? 'open' : ''}`}
        aria-expanded={open}
        onClick={() => (openRow.value = open ? null : row.path)}
      >
        <span class="tl-name" title={title}>
          <Chevron open={open} />
          {title}
        </span>
        <PhaseTrack phases={statusPhases(song, from, todayKey)} sessions={row.sessions} x={x} months={marks} />
        <span class="num">{row.minutes ? `${row.minutes}′` : '–'}</span>
        <span class={stale ? 'stale' : 'muted'}>
          {stale && <WarnIcon />}
          {idle === null ? 'never' : idle === 0 ? 'today' : `${idle} d`}
        </span>
      </button>
      {open && <SongDetail lib={lib} row={row} x={x} />}
    </>
  );
}

function SongDetail({ lib, row, x }: { lib: Library; row: SongRow; x: XScale }) {
  const song = lib.songs[row.path];
  const secs = song.sections ?? [];
  const target = Math.max(100, ...secs.map((s) => s.targetTempo ?? 0));
  // Only tempos you confirmed with "✓ Clean" count as your best; played-back tempos are shown as such.
  const clean = Math.max(0, ...row.sessions.map((s) => s.cleanTempoPercent ?? 0), ...secs.map((s) => s.cleanTempo ?? 0));
  const played = Math.max(0, ...row.sessions.map((s) => s.maxTempoPercent));
  const n = (st: string) => secs.filter((s) => s.status === st).length;
  const learning = n('learning');
  const fresh = n('new');
  return (
    <div class="tl-line tl-detail">
      <div class="tl-facts">
        <StatusBadge status={song.status} />
        {song.artist && <span class="muted">{song.artist}</span>}
        <span>
          {formatMinutes(row.minutes)} in {row.sessions.length} {row.sessions.length === 1 ? 'session' : 'sessions'}
        </span>
        {clean > 0 ? <span>Clean up to {clean}%</span> : played > 0 && <span class="muted">Played back up to {played}%</span>}
        {secs.length > 0 && (
          <div class="tl-sections">
            <div
              class="seg thin"
              role="img"
              aria-label={`${masteredCount(secs)} mastered, ${learning} learning, ${fresh} new sections`}
            >
              {masteredCount(secs) > 0 && <div class="seg-part sec-mastered" style={{ flexGrow: masteredCount(secs) }} />}
              {learning > 0 && <div class="seg-part sec-learning" style={{ flexGrow: learning }} />}
              {fresh > 0 && <div class="seg-part sec-new" style={{ flexGrow: fresh }} />}
            </div>
            <span class="small">
              <b>{masteredCount(secs)}</b> of {secs.length} sections mastered
            </span>
          </div>
        )}
        <a class="button small primary" href={songHref(row.path)}>
          Practice ▶
        </a>
      </div>
      <div class="tl-tempo">
        {isSheetFile(row.path) ? (
          <p class="muted small">Sheet music: practice time only, no tempo.</p>
        ) : row.sessions.some((s) => s.maxTempoPercent > 0) ? (
          <>
            <p class="tempo-legend muted small">
              <span class="tempo-dot clean" aria-hidden="true" /> clean (you confirmed it)
              <span class="tempo-dot played" aria-hidden="true" /> played back
            </p>
            <TempoTrack sessions={row.sessions.filter((s) => s.maxTempoPercent > 0)} target={target} x={x} />
          </>
        ) : (
          <p class="muted small">No sessions in this period{row.lastPracticed ? ` (last on ${fmtDay(row.lastPracticed)})` : ''}.</p>
        )}
      </div>
      <span />
      <span />
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg class={`chevron ${open ? 'open' : ''}`} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function WarnIcon() {
  return (
    <svg class="warn-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-label="Going stale" role="img">
      <path d="M12 3 2 20h20L12 3z" />
      <path d="M12 10v4" />
      <circle cx="12" cy="17" r="0.6" fill="currentColor" />
    </svg>
  );
}
