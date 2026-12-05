import { displayTitle, formatLoop, isSheetFile, formatRelativeDay, songStats, todayList } from '../lib/library';
import { existingPaths, library, songHref } from '../lib/store';
import { barsLabel, nextSection, sectionLabel } from '../lib/sections';
import { ChordIcon } from './Logo';
import { StatusBadge } from './common';

export function Today() {
  const lib = library.value;
  const list = todayList(lib, existingPaths.value);
  const stats = songStats(lib);

  return (
    <div class="page narrow">
      <h1>Today</h1>
      {list.length === 0 ? (
        <div class="empty">
          <p>Nothing on the plan yet.</p>
          <p>
            In the <a href="#/library">library</a>, set songs to <b>Learning</b> or <b>Needs refresh</b>. They show
            up here, least recently practiced first.
          </p>
        </div>
      ) : (
        <ol class="today-list">
          {list.map((path, i) => {
            const song = lib.songs[path];
            const next = nextSection(song.sections ?? []);
            const st = stats.get(path);
            return (
              <li key={path}>
                <a class="today-item" href={songHref(path, next?.id)}>
                  <span class="today-rank">{i + 1}</span>
                  <span class="today-main">
                    <span class="today-title">{displayTitle(path, song)}</span>
                    <span class="muted">{song.artist}</span>
                  </span>
                  <span class="today-next">
                    {next ? (
                      <>
                        <span class="today-section">
                          <ChordIcon size={17} />
                          {sectionLabel(next)}
                        </span>
                        <span class="muted small">
                          {barsLabel(next)}
                          {next.lastTempo ? ` · ${next.lastTempo}%` : ''}
                          {next.targetTempo ? ` → ${next.targetTempo}%` : ''}
                        </span>
                      </>
                    ) : isSheetFile(path) ? (
                      song.lastPage && song.lastPage > 1 ? `Page ${song.lastPage}` : 'From the start'
                    ) : song.lastPractice ? (
                      formatLoop(song.lastPractice)
                    ) : (
                      'From the start'
                    )}
                  </span>
                  <span class="today-meta">
                    <StatusBadge status={song.status} />
                    <span class="muted">
                      {st ? `Practiced ${formatRelativeDay(st.lastPracticed)}` : 'Never practiced'}
                    </span>
                  </span>
                  <span class="today-go">Practice ▶</span>
                </a>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
