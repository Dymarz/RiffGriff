import { effect } from '@preact/signals';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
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
  // The track picker sits next to Play while the control bar has room for it, else next to the title.
  const [trackInBar, setTrackInBar] = useState(true);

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
          {player && !trackInBar && <TrackPicker p={player} inBar={false} />}
        </div>
        <StatusSelect path={path} status={song.status} />
        <button class={showPanel ? 'active' : ''} onClick={() => setShowPanel(!showPanel)} title="Show or hide the side panel">
          Panel
        </button>
      </div>

      {player && (
        <Controls
          p={player}
          trainerOpen={showTrainer}
          toggleTrainer={() => setShowTrainer(!showTrainer)}
          trackInBar={trackInBar}
          setTrackInBar={setTrackInBar}
        />
      )}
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

function Controls({
  p,
  trainerOpen,
  toggleTrainer,
  trackInBar,
  setTrackInBar,
}: {
  p: TabPlayer;
  trainerOpen: boolean;
  toggleTrainer: () => void;
  trackInBar: boolean;
  setTrackInBar: (v: boolean) => void;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  useTrackPickerFit(barRef, p.tracks.value.length > 1, trackInBar, setTrackInBar);
  const loop = p.loop.value;
  const bars = p.barCount.value;
  const num = (e: Event) => Number((e.target as HTMLInputElement).value) - 1;
  return (
    <div class="controls" ref={barRef}>
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title="Space">
        {p.playing.value ? '❚❚ Pause' : '▶ Play'}
      </button>
      <button onClick={() => p.stop()} title="Esc">
        ■
      </button>
      {trackInBar && <TrackPicker p={p} inBar />}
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

/**
 * Keeps the track picker in the control bar while everything fits on one line there. Otherwise it
 * moves next to the song title. Measures the bar's items instead of using a breakpoint, because
 * the themes have buttons of different widths.
 */
function useTrackPickerFit(barRef: { current: HTMLDivElement | null }, multi: boolean, inBar: boolean, setInBar: (v: boolean) => void) {
  const pickerWidth = useRef(170);
  const check = () => {
    const bar = barRef.current;
    if (!bar || !multi) return;
    const cs = getComputedStyle(bar);
    const gap = parseFloat(cs.columnGap) || 0;
    const room = bar.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let need = 0;
    let n = 0;
    for (const el of bar.children as HTMLCollectionOf<HTMLElement>) {
      if (el.classList.contains('track-picker')) {
        pickerWidth.current = el.offsetWidth;
        continue;
      }
      need += el.offsetWidth;
      n++;
    }
    need += pickerWidth.current + gap * n;
    // A little slack before moving back, so it doesn't flip while widths change by a pixel.
    const fits = inBar ? need <= room : need + 16 <= room;
    if (fits !== inBar) setInBar(fits);
  };
  useLayoutEffect(check); // after every render: buttons appear and labels change width
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const ro = new ResizeObserver(check);
    ro.observe(bar);
    return () => ro.disconnect();
  });
}

function TrackPicker({ p, inBar }: { p: TabPlayer; inBar: boolean }) {
  const tracks = p.tracks.value;
  const kinds = p.trackKinds.value;
  if (tracks.length < 2) return null;
  const current = p.trackIndex.value;
  return (
    <label class={`track-picker ${inBar ? 'in-bar' : 'in-title'}`} title={kinds[current] ? `Track: ${kinds[current]}` : 'Track'}>
      <GuitarIcon />
      <span class={inBar ? 'sr-only' : 'muted'}>Track</span>
      <select value={current} onChange={(e) => p.setTrack(Number((e.target as HTMLSelectElement).value))}>
        {tracks.map((t, i) => (
          <option key={i} value={i}>
            {t}
            {!inBar && kinds[i] ? ` · ${kinds[i]}` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

function GuitarIcon() {
  return (
    <svg class="guitar-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M13 11l7-7M18.5 2.5l3 3" />
      <path d="M10.5 9.5c-1.5-1.5-4-1-5 .5-.6.9-.5 2-1.6 2.6C2.2 13.3 2 15.6 3.6 17.6l2.8 2.8c2 1.6 4.3 1.4 5-.3.6-1.1 1.7-1 2.6-1.6 1.5-1 2-3.5.5-5z" />
      <circle cx="9" cy="15" r="1.5" />
    </svg>
  );
}
