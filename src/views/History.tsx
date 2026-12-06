import { signal } from '@preact/signals';
import {
  INTENSITY_THRESHOLDS,
  RANGES,
  rangeStart,
  statusChanges,
  weeklyTotals,
  type RangeId,
  currentStreak,
  formatMinutes,
  intensity,
  minutesByDay,
  monthMinutes,
  monthWeeks,
  sessionsOnDay,
  weekMinutes,
} from '../lib/history';
import { displayTitle, today } from '../lib/library';
import { files, library, songHref } from '../lib/store';
import { SongMeters, StatusSplit, WeeklyColumns, fmtDay } from './charts';
import { HistorySongs } from './HistorySongs';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Module-level so the selection survives switching views.
const shownMonth = signal<{ year: number; month: number } | null>(null); // null = current month
const selectedDay = signal<string | null>(null); // null = today
const tab = signal<'overview' | 'songs'>('overview');
const range = signal<RangeId>('6m');

function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function bucketLabel(level: number): string {
  const t = INTENSITY_THRESHOLDS;
  if (level === 0) return 'No practice';
  if (level === t.length) return `${t[level - 1]}+ min`;
  return `${t[level - 1]}–${t[level] - 1} min`;
}

export function HistoryView() {
  const lib = library.value;
  const todayKey = today();
  const [ty, tm] = todayKey.split('-').map(Number);
  const { year, month } = shownMonth.value ?? { year: ty, month: tm };
  const day = selectedDay.value ?? todayKey;

  const byDay = minutesByDay(lib.sessions);
  const total = lib.sessions.reduce((sum, s) => sum + s.minutes, 0);
  const streak = currentStreak(byDay, todayKey);
  const weeks = monthWeeks(year, month);
  const monthName = new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  const goMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    shownMonth.value = { year: d.getFullYear(), month: d.getMonth() + 1 };
  };
  const goToday = () => {
    shownMonth.value = null;
    selectedDay.value = null;
  };

  const rangeWeeks = RANGES.find((r) => r.id === range.value)!.weeks;
  const from = rangeStart(todayKey, rangeWeeks);

  return (
    <div class="page narrow history">
      <h1>History</h1>

      <div class="stats">
        <Stat label="Current streak" value={`${streak} ${streak === 1 ? 'day' : 'days'}`} />
        <Stat label="This week" value={formatMinutes(weekMinutes(byDay, todayKey))} />
        <Stat
          label={new Date(ty, tm - 1, 1).toLocaleDateString('en-GB', { month: 'long' })}
          value={formatMinutes(monthMinutes(byDay, ty, tm))}
        />
        <Stat
          label="All time"
          value={formatMinutes(total)}
          sub={`${lib.sessions.length} ${lib.sessions.length === 1 ? 'session' : 'sessions'}`}
        />
      </div>

      <div class="history-bar">
        <div class="tabs" role="tablist" aria-label="Dashboard">
          <button role="tab" aria-selected={tab.value === 'overview'} class={tab.value === 'overview' ? 'active' : ''} onClick={() => (tab.value = 'overview')}>
            Overview
          </button>
          <button role="tab" aria-selected={tab.value === 'songs'} class={tab.value === 'songs' ? 'active' : ''} onClick={() => (tab.value = 'songs')}>
            Songs
          </button>
        </div>
        <div class="range-filter" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r.id} class={r.id === range.value ? 'active' : ''} aria-pressed={r.id === range.value} onClick={() => (range.value = r.id)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {tab.value === 'songs' ? (
        <HistorySongs lib={lib} from={from} todayKey={todayKey} weeks={rangeWeeks} />
      ) : (
        <Overview from={from} todayKey={todayKey} weeks={rangeWeeks} byDay={byDay} />
      )}

      {tab.value === 'overview' && (
        <>
      <section class="calendar-card">
        <div class="calendar-head">
          <button class="icon" onClick={() => goMonth(-1)} aria-label="Previous month">
            ‹
          </button>
          <h2>{monthName}</h2>
          <button class="icon" onClick={() => goMonth(1)} aria-label="Next month">
            ›
          </button>
          <div class="spacer" />
          <button class="small" onClick={goToday}>
            Today
          </button>
        </div>

        <div class="calendar" role="grid" aria-label={`Practice minutes, ${monthName}`}>
          {WEEKDAYS.map((w) => (
            <div class="weekday" role="columnheader">
              {w}
            </div>
          ))}
          {weeks.flat().map((d, i) => {
            if (!d) return <div key={`empty-${i}`} class="cell outside" />;
            const min = byDay.get(d) ?? 0;
            const level = intensity(min);
            const label = `${parseDay(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}: ${
              min ? formatMinutes(min) : 'no practice'
            }`;
            return (
              <button
                key={d}
                role="gridcell"
                class={`cell level-${level} ${d === todayKey ? 'today' : ''} ${d === day ? 'selected' : ''} ${
                  d > todayKey ? 'future' : ''
                }`}
                title={label}
                aria-label={label}
                aria-selected={d === day}
                onClick={() => (selectedDay.value = d)}
              >
                <span class="cell-day">{Number(d.slice(8))}</span>
                {min > 0 && <span class="cell-min">{min}′</span>}
              </button>
            );
          })}
        </div>

        <div class="legend" aria-label="Legend">
          <span class="muted small">Less</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span class={`swatch level-${l}`} title={bucketLabel(l)} />
          ))}
          <span class="muted small">More</span>
          <span class="muted small legend-note">Minutes per day: 1–14 · 15–29 · 30–59 · 60+</span>
        </div>
      </section>

      <DayDetails day={day} />
        </>
      )}
    </div>
  );
}

function Overview({ from, todayKey, weeks, byDay }: { from: string; todayKey: string; weeks: number; byDay: Map<string, number> }) {
  const lib = library.value;
  const totals = weeklyTotals(byDay, todayKey, weeks);
  const sum = totals.reduce((s, w) => s + w.minutes, 0);
  const active = totals.filter((w) => w.minutes > 0).length;
  const mastered = statusChanges(lib, 'mastered').slice(0, 4);
  return (
    <div class="dash">
      <section class="card">
        <div class="card-head">
          <h2>Minutes per week</h2>
          <span class="muted small">
            avg {formatMinutes(Math.round(sum / weeks))} · practiced in {active} of {weeks} weeks · weeks start on Monday
          </span>
        </div>
        <WeeklyColumns weeks={totals} />
      </section>
      <div class="dash-grid">
        <section class="card">
          <h2>Time per song</h2>
          <SongMeters lib={lib} from={from} to={todayKey} />
        </section>
        <section class="card">
          <h2>Your library</h2>
          <StatusSplit lib={lib} />
          {mastered.length > 0 && (
            <>
              <h3 class="small muted">Recently mastered</h3>
              <ul class="plain">
                {mastered.map((c) => (
                  <li key={c.song + c.date}>
                    <span class="muted small date">{fmtDay(c.date)}</span>{' '}
                    <a href={songHref(c.song)} class="song-link">
                      {displayTitle(c.song, lib.songs[c.song])}
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div class="stat">
      <span class="stat-label">{label}</span>
      <span class="stat-value">{value}</span>
      {sub && <span class="muted small">{sub}</span>}
    </div>
  );
}

function DayDetails({ day }: { day: string }) {
  const lib = library.value;
  const sessions = sessionsOnDay(lib.sessions, day);
  const title = parseDay(day).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const total = sessions.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <section class="day-details">
      <h2>
        {title}
        {total > 0 && <span class="muted"> · {formatMinutes(total)}</span>}
      </h2>
      {sessions.length === 0 ? (
        <p class="muted">No practice on this day.</p>
      ) : (
        <table class="sessions">
          <thead>
            <tr>
              <th>Time</th>
              <th>Song</th>
              <th class="num">Minutes</th>
              <th class="num">Max tempo</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => {
              const name = displayTitle(s.song, lib.songs[s.song]);
              return (
                <tr key={s.date + s.song}>
                  <td class="muted">{s.date.slice(11, 16)}</td>
                  <td>
                    {files.value.has(s.song) ? (
                      <a href={songHref(s.song)} class="song-link">
                        {name}
                      </a>
                    ) : (
                      <span title="File not found">{name}</span>
                    )}
                    {lib.songs[s.song]?.artist && <span class="muted"> · {lib.songs[s.song].artist}</span>}
                  </td>
                  <td class="num">{s.minutes}</td>
                  <td class="num">{s.maxTempoPercent ? `${s.maxTempoPercent}%` : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
