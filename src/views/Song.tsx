import { effect } from '@preact/signals';
import { useEffect, useRef, useState } from 'preact/hooks';
import { displayTitle, updateSong, upsertSession, type LastPractice } from '../lib/library';
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP, TabPlayer } from '../lib/player';
import { PracticeTimer, localIso } from '../lib/practice';
import { creditLoop } from '../lib/sections';
import { files, flush, library, mutate } from '../lib/store';
import { StatusSelect } from './common';
import { SectionBar, SectionsPanel, setSections } from './Sections';
import { ChordIcon } from './Logo';
import { TrainerPanel } from './Trainer';

export function SongView({ path, sectionId }: { path: string; sectionId?: string }) {
  const song = library.value.songs[path];
  const handle = files.value.get(path);
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<TabPlayer | null>(null);
  const [showPanel, setShowPanel] = useState(true);
  const [panelTab, setPanelTab] = useState<'sections' | 'notes'>('sections');
  const [showTrainer, setShowTrainer] = useState(false);

  useEffect(() => {
    if (!handle || !hostRef.current || !scrollRef.current) return;
    const p = new TabPlayer(hostRef.current, scrollRef.current);
    const timer = new PracticeTimer(path);
    const initial = library.value.songs[path]?.lastPractice;
    // Opened from Today with a section: start right there, at its last tempo.
    const section = sectionId ? library.value.songs[path]?.sections?.find((s) => s.id === sectionId) : undefined;
    let loaded = false;
    let cancelled = false;

    void handle
      .getFile()
      .then((f) => f.arrayBuffer())
      .then((buf) => {
        if (cancelled) return;
        p.load(new Uint8Array(buf), {
          trackIndex: initial?.trackIndex,
          tempoPercent: section?.lastTempo ?? initial?.tempoPercent,
          loop: section ? { fromBar: section.fromBar, toBar: section.toBar } : initial?.loop,
        });
      })
      .catch((e) => (p.error.value = `Could not read file: ${(e as Error).message}`));

    // Remember loop, tempo and track as "next spot" for the Heute view.
    const disposeLast = effect(() => {
      const lp: LastPractice = {
        trackIndex: p.trackIndex.value,
        loop: p.loop.value,
        tempoPercent: p.tempo.value,
      };
      if (p.loading.value) return;
      if (!loaded) {
        loaded = true; // don't write just because the song was opened
        return;
      }
      mutate((lib) => {
        const cur = lib.songs[path];
        if (!cur || JSON.stringify(cur.lastPractice) === JSON.stringify(lp)) return lib;
        return updateSong(lib, path, { lastPractice: lp });
      });
    });

    // Every completed loop repetition counts for the sections it covers.
    let firstLoopCount = true;
    const disposeCredit = p.loopCount.subscribe(() => {
      if (firstLoopCount) return void (firstLoopCount = false); // subscribe() fires once immediately
      const loop = p.loop.peek();
      if (!loop || !p.loopEnabled.peek()) return;
      setSections(path, (list) => creditLoop(list, loop, p.tempo.peek(), localIso(new Date())));
    });

    // Measure playing time; tempo changes while playing raise the session's max tempo.
    const disposeTimer = effect(() => timer.setPlaying(p.playing.value, p.tempo.peek()));
    const disposeTempo = effect(() => timer.noteTempo(p.tempo.value));

    const saveSession = () => {
      const s = timer.session();
      if (s) {
        mutate((lib) => upsertSession(lib, s));
        void flush();
      }
    };
    const onHidden = () => document.visibilityState === 'hidden' && saveSession();
    document.addEventListener('visibilitychange', onHidden);
    window.addEventListener('pagehide', saveSession);

    setPlayer(p);
    return () => {
      cancelled = true;
      timer.setPlaying(false, p.tempo.peek());
      saveSession();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('pagehide', saveSession);
      disposeLast();
      disposeTimer();
      disposeTempo();
      disposeCredit();
      p.destroy();
      setPlayer(null);
    };
  }, [path, handle, sectionId]);

  useKeyboard(player);
  const sections = song?.sections ?? [];

  if (!song || !handle) {
    return (
      <div class="page narrow">
        <h1>Song not found</h1>
        <p>
          <code>{path}</code> is not in the folder (anymore). <a href="#/library">Back to the library</a>
        </p>
      </div>
    );
  }

  return (
    <div class="song">
      <div class="song-head">
        <a href="#/library" class="back" title="Back to the library">
          ←
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          {song.artist && <span class="muted">{song.artist}</span>}
        </div>
        <StatusSelect path={path} status={song.status} />
        {player && player.tracks.value.length > 1 && (
          <select
            value={player.trackIndex.value}
            onChange={(e) => player.setTrack(Number((e.target as HTMLSelectElement).value))}
            title="Track"
          >
            {player.tracks.value.map((t, i) => (
              <option value={i}>{t}</option>
            ))}
          </select>
        )}
        <button class={showPanel ? 'active' : ''} onClick={() => setShowPanel(!showPanel)} title="Show or hide the side panel">
          Panel
        </button>
      </div>

      {player && <Controls p={player} trainerOpen={showTrainer} toggleTrainer={() => setShowTrainer(!showTrainer)} />}
      {player && showTrainer && <TrainerPanel p={player} path={path} />}
      {player && <SectionBar p={player} sections={sections} />}

      <div class="song-body">
        <div class="score-scroll" ref={scrollRef}>
          {player?.loading.value && <div class="overlay">Loading tab…</div>}
          {player?.error.value && <div class="notice error">Error: {player.error.value}</div>}
          <div ref={hostRef} class="score" />
        </div>
        {showPanel && (
          <aside class="notes">
            <div class="tabs" role="tablist">
              <button role="tab" aria-selected={panelTab === 'sections'} class={panelTab === 'sections' ? 'active' : ''} onClick={() => setPanelTab('sections')}>
                <ChordIcon size={17} />
                Sections{sections.length > 0 && <span class="count">{sections.length}</span>}
              </button>
              <button role="tab" aria-selected={panelTab === 'notes'} class={panelTab === 'notes' ? 'active' : ''} onClick={() => setPanelTab('notes')}>
                Notes
              </button>
            </div>
            {panelTab === 'sections' && player && <SectionsPanel p={player} path={path} sections={sections} />}
            {panelTab === 'notes' && (
            <label class="notes-field">
              <span class="sr-only">Notes</span>
              <textarea
                value={song.notes}
                placeholder="Fingerings, tricky spots, goals…"
                onChange={(e) =>
                  mutate((lib) => updateSong(lib, path, { notes: (e.target as HTMLTextAreaElement).value }))
                }
              />
            </label>
            )}
            <div class="help muted small">
              <b>Loop:</b> drag across bars, Shift-click to extend.
              <br />
              <b>Keys:</b> Space play/pause · L loop on/off · +/− tempo · Esc stop
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function Controls({ p, trainerOpen, toggleTrainer }: { p: TabPlayer; trainerOpen: boolean; toggleTrainer: () => void }) {
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const num = (e: Event) => Number((e.target as HTMLInputElement).value) - 1;
  return (
    <div class="controls">
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title="Space">
        {p.playing.value ? '❚❚ Pause' : '▶ Play'}
      </button>
      <button onClick={() => p.stop()} title="Esc">
        ■
      </button>
      <span class="pos muted">
        Bar {p.currentBar.value + 1} / {bars}
      </span>
      {!p.ready.value && !p.loading.value && <span class="muted small">Loading sounds…</span>}

      <div class="group">
        <button
          class={p.loopEnabled.value ? 'active' : ''}
          disabled={!loop}
          onClick={() => p.setLoopEnabled(!p.loopEnabled.value)}
          title={loop ? 'Loop on/off (L)' : 'Select bars in the tab first'}
        >
          ⟳ Loop
        </button>
        <label class="inline">
          Bars
          <input
            type="number"
            min={1}
            max={bars}
            value={loop ? loop.fromBar + 1 : ''}
            placeholder="–"
            onChange={(e) => p.setLoop({ fromBar: num(e), toBar: Math.max(num(e), loop?.toBar ?? num(e)) })}
          />
          to
          <input
            type="number"
            min={1}
            max={bars}
            value={loop ? loop.toBar + 1 : ''}
            placeholder="–"
            onChange={(e) => p.setLoop({ fromBar: Math.min(num(e), loop?.fromBar ?? num(e)), toBar: num(e) })}
          />
        </label>
        {loop && (
          <button class="icon" onClick={() => p.clearLoop()} title="Remove loop">
            ✕
          </button>
        )}
      </div>

      <div class="group tempo">
        <button onClick={() => p.setTempo(p.tempo.value - TEMPO_STEP)} title="Slower (−)">
          −
        </button>
        <input
          type="range"
          min={TEMPO_MIN}
          max={TEMPO_MAX}
          step={TEMPO_STEP}
          value={p.tempo.value}
          onInput={(e) => p.setTempo(Number((e.target as HTMLInputElement).value))}
        />
        <button onClick={() => p.setTempo(p.tempo.value + TEMPO_STEP)} title="Faster (+)">
          +
        </button>
        <span class="tempo-value" onDblClick={() => p.setTempo(100)} title="Double-click to reset to 100%">
          {p.tempo.value}%<span class="muted"> · {Math.round((p.baseBpm.value * p.tempo.value) / 100)} BPM</span>
        </span>
      </div>

      <div class="group">
        <button class={p.metronome.value ? 'active' : ''} onClick={() => p.setMetronome(!p.metronome.value)}>
          Metronome
        </button>
        <button class={p.countIn.value ? 'active' : ''} onClick={() => p.setCountIn(!p.countIn.value)}>
          Count-in
        </button>
        <button class={trainerOpen ? 'active' : ''} onClick={toggleTrainer} title="Raise the tempo step by step">
          Tempo trainer
        </button>
      </div>
    </div>
  );
}

function useKeyboard(p: TabPlayer | null) {
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case ' ':
          p.playPause();
          break;
        case 'l':
        case 'L':
          p.setLoopEnabled(!p.loopEnabled.value);
          break;
        case '+':
          p.setTempo(p.tempo.value + TEMPO_STEP);
          break;
        case '-':
          p.setTempo(p.tempo.value - TEMPO_STEP);
          break;
        case 'Escape':
          p.stop();
          break;
        default:
          return;
      }
      e.preventDefault();
      // A focused button would otherwise also be "clicked" by the space key on keyup.
      if (t instanceof HTMLButtonElement) t.blur();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p]);
}
