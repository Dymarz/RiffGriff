import { effect, signal } from '@preact/signals';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, updateSong, upsertSession, type LastPractice } from '../lib/library';
import { CAPO_MAX, GUITAR_SOUNDS, LOOP_GAPS, audible, isEmptyMix, normalizeGuitarSound, normalizeLoopGap, normalizeMix, toggleIn, type GuitarSound, type TrackMix } from '../lib/mix';
import { TEMPO_MAX, TEMPO_MIN, TEMPO_STEP, TabPlayer } from '../lib/player';
import { PracticeTimer, localIso } from '../lib/practice';
import { confirmClean, creditLoop, sectionLabel, sectionsInLoop } from '../lib/sections';
import { files, keepSession, library, mutate } from '../lib/store';
import { showToast } from '../lib/toast';
import { StatusSelect, formatClock } from './common';
import { SectionBar, SectionsPanel, setSections } from './Sections';
import { ChordIcon } from './Logo';
import { TrainerPanel } from './Trainer';
import { PlanNudge } from './PlanNudge';
import { TabClickOptions } from './TabClickOptions';
import { t } from '../lib/i18n';

export function SongView({ path, sectionId }: { path: string; sectionId?: string }) {
  const song = library.value.songs[path];
  const file = files.value.get(path);
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<TabPlayer | null>(null);
  const [showPanel, setShowPanel] = useState(true);
  const [panelTab, setPanelTab] = useState<'sections' | 'notes'>('sections');
  const [showTrainer, setShowTrainer] = useState(false);
  // The track picker sits next to Play while the control bar has room for it, else next to the title.
  const [trackInBar, setTrackInBar] = useState(true);
  // Practice time also counts without playback once the timer is started by hand (playing along).
  const manual = useMemo(() => signal(false), [path]);
  const timerRef = useRef<PracticeTimer | null>(null);

  useEffect(() => {
    if (!file || !hostRef.current || !scrollRef.current) return;
    const p = new TabPlayer(hostRef.current, scrollRef.current);
    const timer = new PracticeTimer(path);
    timerRef.current = timer;
    const initial = library.value.songs[path]?.lastPractice;
    // Opened from Today with a section: start right there, at its last tempo.
    const section = sectionId ? library.value.songs[path]?.sections?.find((s) => s.id === sectionId) : undefined;
    let loaded = false;
    let cancelled = false;
    p.setLoopGap(loadLoopGap());
    const disposeGap = p.loopGap.subscribe((g) => saveLoopGap(g));

    void file
      .getFile()
      .then((f) => f.arrayBuffer())
      .then((buf) => {
        if (cancelled) return;
        p.load(new Uint8Array(buf), {
          trackIndex: initial?.trackIndex,
          tempoPercent: section?.lastTempo ?? initial?.tempoPercent,
          loop: section ? { fromBar: section.fromBar, toBar: section.toBar } : initial?.loop,
        });
        p.setMix(normalizeMix(library.value.songs[path]?.mix, Number.MAX_SAFE_INTEGER));
        const playCapo = library.value.songs[path]?.playCapo;
        p.setPlayCapo(typeof playCapo === 'number' ? playCapo : null);
        p.setGuitarSound(normalizeGuitarSound(library.value.songs[path]?.guitarSound));
      })
      .catch((e) => (p.error.value = t().song.readError((e as Error).message)));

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

    // Measure playing time (the rest between loop repetitions counts too); tempo changes while
    // playing raise the session's max tempo.
    // Time counted by hand alone has no tempo (maxTempoPercent stays as it is).
    const disposeTimer = effect(() => {
      const playing = p.active.value;
      timer.setPlaying(playing || manual.value, playing ? p.tempo.peek() : 0);
      if (playing) timer.noteTempo(p.tempo.peek());
    });
    const disposeTempo = effect(() => {
      if (p.active.value) timer.noteTempo(p.tempo.value);
    });

    const endSession = keepSession(() => {
      const list = timer.sessions();
      if (list.length) mutate((lib) => list.reduce(upsertSession, lib));
    });

    setPlayer(p);
    return () => {
      cancelled = true;
      timer.setPlaying(false, p.tempo.peek());
      endSession();
      disposeLast();
      disposeTimer();
      disposeTempo();
      disposeCredit();
      disposeGap();
      p.destroy();
      setPlayer(null);
      timerRef.current = null;
      manual.value = false;
    };
  }, [path, file, sectionId, manual]);

  // "✓ Clean": you played the loop (or the song) cleanly at the current tempo.
  const onClean = () => {
    if (!player) return;
    const tempo = player.tempo.peek();
    const loop = player.loopEnabled.peek() ? player.loop.peek() : null;
    timerRef.current?.noteClean(tempo);
    const list = library.peek().songs[path]?.sections ?? [];
    const covered = loop ? list.filter((s) => sectionsInLoop(list, loop).includes(s.id)) : [];
    if (loop && covered.length) setSections(path, (l) => confirmClean(l, loop, tempo, localIso(new Date())));
    showToast(
      covered.length ? t().song.cleanSections(tempo, covered.map(sectionLabel).join(', ')) : t().song.cleanSession(tempo),
      'info',
      3000,
    );
  };
  const planSeconds = useMemo(() => () => timerRef.current?.seconds ?? 0, []);
  const keys = useMemo(() => ({ toggleTimer: () => (manual.value = !manual.value) }), [manual]);
  useKeyboard(player, keys.toggleTimer, onClean);
  const sections = song?.sections ?? [];
  const L = t().song;

  if (!song || !file) {
    return (
      <div class="page narrow">
        <h1>{L.notFound}</h1>
        <p>
          <code>{path}</code> {L.notInFolder} <a href="#/library">{L.backToLibrary}</a>
        </p>
      </div>
    );
  }

  return (
    <div class="song">
      <PlanNudge path={path} seconds={planSeconds} />
      <div class="song-head">
        <a href="#/library" class="back" title={L.backToLibrary} aria-label={L.backToLibrary}>
          <span aria-hidden="true">←</span>
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          {song.artist && <span class="muted">{song.artist}</span>}
          {player && !trackInBar && <TrackPicker p={player} path={path} inBar={false} />}
          {player && <CapoSelect p={player} path={path} />}
          {player && <GuitarSelect p={player} path={path} />}
        </div>
        {player && <PracticeClock p={player} manual={manual} timer={timerRef} />}
        <StatusSelect path={path} status={song.status} />
        <button class={showPanel ? 'active' : ''} onClick={() => setShowPanel(!showPanel)} title={L.panelTitle}>
          {L.panel}
        </button>
      </div>

      {player && (
        <Controls
          p={player}
          path={path}
          trainerOpen={showTrainer}
          toggleTrainer={() => setShowTrainer(!showTrainer)}
          trackInBar={trackInBar}
          setTrackInBar={setTrackInBar}
        />
      )}
      {player && showTrainer && <TrainerPanel p={player} path={path} />}
      {player && <SectionBar p={player} sections={sections} onClean={onClean} />}

      <div class="song-body">
        <div class="score-scroll" ref={scrollRef}>
          {player?.loading.value && <div class="overlay">{L.loadingTab}</div>}
          {player?.error.value && <div class="notice error">{L.error(player.error.value)}</div>}
          <div ref={hostRef} class="score" />
        </div>
        {showPanel && (
          <aside class="notes">
            <div class="tabs" role="tablist">
              <button role="tab" aria-selected={panelTab === 'sections'} class={panelTab === 'sections' ? 'active' : ''} onClick={() => setPanelTab('sections')}>
                <ChordIcon size={17} />
                {L.sections}{sections.length > 0 && <span class="count">{sections.length}</span>}
              </button>
              <button role="tab" aria-selected={panelTab === 'notes'} class={panelTab === 'notes' ? 'active' : ''} onClick={() => setPanelTab('notes')}>
                {L.notes}
              </button>
            </div>
            {panelTab === 'sections' && player && <SectionsPanel p={player} path={path} sections={sections} />}
            {panelTab === 'notes' && (
            <label class="notes-field">
              <span class="sr-only">{L.notes}</span>
              <textarea
                value={song.notes}
                placeholder={L.notesPlaceholder}
                onChange={(e) =>
                  mutate((lib) => updateSong(lib, path, { notes: (e.target as HTMLTextAreaElement).value }))
                }
              />
            </label>
            )}
            <div class="help muted small">{L.help}</div>
          </aside>
        )}
      </div>
    </div>
  );
}

function Controls({
  p,
  path,
  trainerOpen,
  toggleTrainer,
  trackInBar,
  setTrackInBar,
}: {
  p: TabPlayer;
  path: string;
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
  const L = t().song;
  return (
    <div class="controls" ref={barRef}>
      <button class="play primary" disabled={!p.ready.value} onClick={() => p.playPause()} title={L.keySpace}>
        {p.active.value ? L.pause : L.play}
      </button>
      <button onClick={() => p.stop()} title={L.stop} aria-label={L.stop}>
        <span aria-hidden="true">■</span>
      </button>
      {trackInBar && <TrackPicker p={p} path={path} inBar />}
      <span class="pos muted">{L.barOf(p.currentBar.value + 1, bars)}</span>
      {!p.ready.value && !p.loading.value && <span class="muted small">{L.loadingSounds}</span>}

      <div class="group">
        <button
          class={`${p.loopEnabled.value ? 'active' : ''} ${p.resting.value ? 'resting' : ''}`}
          aria-pressed={p.loopEnabled.value}
          disabled={!loop}
          onClick={() => p.setLoopEnabled(!p.loopEnabled.value)}
          title={loop ? L.loopTitle : L.selectBarsFirst}
        >
          {L.loop}
        </button>
        <label class="inline">
          {L.bars}
          <input
            type="number"
            min={1}
            max={bars}
            value={loop ? loop.fromBar + 1 : ''}
            aria-label={L.loopFrom}
            placeholder="–"
            onChange={(e) => p.setLoop({ fromBar: num(e), toBar: Math.max(num(e), loop?.toBar ?? num(e)) })}
          />
          {L.to}
          <input
            type="number"
            min={1}
            max={bars}
            value={loop ? loop.toBar + 1 : ''}
            aria-label={L.loopTo}
            placeholder="–"
            onChange={(e) => p.setLoop({ fromBar: Math.min(num(e), loop?.fromBar ?? num(e)), toBar: num(e) })}
          />
        </label>
        {loop && (
          <button class="icon" onClick={() => p.clearLoop()} title={L.removeLoop} aria-label={L.removeLoop}>
            <span aria-hidden="true">✕</span>
          </button>
        )}
        <label class="loop-gap" title={L.restTitle}>
          <span class="sr-only">{L.restLabel}</span>
          <select value={p.loopGap.value} onChange={(e) => p.setLoopGap(normalizeLoopGap(Number((e.target as HTMLSelectElement).value)))}>
            {LOOP_GAPS.map((g) => (
              <option key={g} value={g}>
                {g === 0 ? L.noRest : L.rest(g)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div class="group tempo">
        <button onClick={() => p.setTempo(p.tempo.value - TEMPO_STEP)} title={L.slower} aria-label={L.slower}>
          −
        </button>
        <input
          type="range"
          min={TEMPO_MIN}
          max={TEMPO_MAX}
          step={TEMPO_STEP}
          value={p.tempo.value}
          aria-label={L.tempo}
          aria-valuetext={`${p.tempo.value}%`}
          onInput={(e) => p.setTempo(Number((e.target as HTMLInputElement).value))}
        />
        <button onClick={() => p.setTempo(p.tempo.value + TEMPO_STEP)} title={L.faster} aria-label={L.faster}>
          +
        </button>
        <span class="tempo-value" onDblClick={() => p.setTempo(100)} title={L.resetTempo}>
          {p.tempo.value}%<span class="muted"> · {Math.round((p.baseBpm.value * p.tempo.value) / 100)} BPM</span>
        </span>
      </div>

      <div class="group">
        <span class="split">
          <button class={p.metronome.value ? 'active' : ''} aria-pressed={p.metronome.value} onClick={() => p.setMetronome(!p.metronome.value)}>
            {L.metronome}
          </button>
          <TabClickOptions p={p} />
        </span>
        <button class={p.countIn.value ? 'active' : ''} aria-pressed={p.countIn.value} onClick={() => p.setCountIn(!p.countIn.value)}>
          {L.countIn}
        </button>
        <button class={trainerOpen ? 'active' : ''} aria-pressed={trainerOpen} onClick={toggleTrainer} title={L.trainerTitle} aria-label={L.trainer}>
          {L.trainerButton}
        </button>
      </div>
    </div>
  );
}

function useKeyboard(p: TabPlayer | null, onTimerKey?: () => void, onCleanKey?: () => void) {
  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return;
      // Space on a focused button or link presses that button (keyboard users rely on it).
      if (e.key === ' ' && t.closest('button, a, summary, [role="button"]')) return;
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
        case 't':
        case 'T':
          onTimerKey?.();
          break;
        case 'c':
        case 'C':
          onCleanKey?.();
          break;
        default:
          return;
      }
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [p, onTimerKey, onCleanKey]);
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

function TrackPicker({ p, path, inBar }: { p: TabPlayer; path: string; inBar: boolean }) {
  const tracks = p.tracks.value;
  const kinds = p.trackKinds.value;
  if (tracks.length < 2) return null;
  const current = p.trackIndex.value;
  const L = t().song;
  return (
    <div class={`track-picker ${inBar ? 'in-bar' : 'in-title'}`}>
    <label title={kinds[current] ? L.trackTitle(kinds[current]) : L.track}>
      <GuitarIcon />
      <span class={inBar ? 'sr-only' : 'muted'}>{L.track}</span>
      <select value={current} onChange={(e) => p.setTrack(Number((e.target as HTMLSelectElement).value))}>
        {tracks.map((t, i) => (
          <option key={i} value={i}>
            {t}
            {!inBar && kinds[i] ? ` · ${kinds[i]}` : ''}
          </option>
        ))}
      </select>
    </label>
    <MixButton p={p} path={path} />
    </div>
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

const LOOP_GAP_KEY = 'riffgriff.loopGap';

/** The rest between loop repetitions is a habit, not a song setting: kept per device. */
function loadLoopGap() {
  try {
    return normalizeLoopGap(Number(localStorage.getItem(LOOP_GAP_KEY)));
  } catch {
    return 0;
  }
}

function saveLoopGap(g: number) {
  try {
    if (g) localStorage.setItem(LOOP_GAP_KEY, String(g));
    else localStorage.removeItem(LOOP_GAP_KEY);
  } catch {
    /* storage unavailable: keep it for this visit only */
  }
}

/**
 * Tabs written with a capo: choose the capo fret to *hear* (e.g. none when practising without capo).
 * The notation and fret numbers stay as written; stored per song.
 */
function CapoSelect({ p, path }: { p: TabPlayer; path: string }) {
  const capo = p.capo.value;
  if (!p.hasPitched.value) return null;
  const play = p.playCapo.value;
  const L = t().song;
  const set = (v: string) => {
    const fret = v === '' ? null : Number(v);
    p.setPlayCapo(fret === capo ? null : fret);
    mutate((lib) => updateSong(lib, path, { playCapo: fret === null || fret === capo ? undefined : fret }));
  };
  const frets = Array.from({ length: Math.max(capo, CAPO_MAX) + 1 }, (_, i) => i);
  return (
    <label class={`sound-select capo-select ${play !== null ? 'changed' : ''}`} title={L.capoTitle(capo)}>
      <span class="muted">{L.capoSound}</span>
      <select value={play === null ? '' : String(play)} onChange={(e) => set((e.target as HTMLSelectElement).value)}>
        <option value="">{L.capoAsWritten(capo)}</option>
        {frets
          .filter((f) => f !== capo)
          .map((f) => (
            <option key={f} value={f}>
              {f === 0 ? L.capoNone : L.capoAt(f)}
            </option>
          ))}
      </select>
    </label>
  );
}

/** Play the guitar tracks with another guitar sound (nylon, clean, distorted …); stored per song. */
function GuitarSelect({ p, path }: { p: TabPlayer; path: string }) {
  if (!p.hasGuitar.value) return null;
  const sound = p.guitarSound.value;
  const L = t().song;
  const set = (v: GuitarSound) => {
    p.setGuitarSound(v);
    mutate((lib) => updateSong(lib, path, { guitarSound: v === 'tab' ? undefined : v }));
  };
  return (
    <label class={`sound-select guitar-select ${sound !== 'tab' ? 'changed' : ''}`} title={L.guitarTitle}>
      <span class="muted">{L.guitarLabel}</span>
      <select value={sound} onChange={(e) => set(normalizeGuitarSound((e.target as HTMLSelectElement).value))}>
        {GUITAR_SOUNDS.map((g) => (
          <option key={g} value={g}>
            {L.guitarSounds[g]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Mute and solo per track, stored per song. Only for files with more than one track. */
function MixButton({ p, path }: { p: TabPlayer; path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const tracks = p.tracks.value;
  const kinds = p.trackKinds.value;
  const mix = p.mix.value;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (tracks.length < 2) return null;

  const set = (next: TrackMix) => {
    p.setMix(next);
    mutate((lib) => updateSong(lib, path, { mix: isEmptyMix(next) ? undefined : next }));
  };
  const shown = p.trackIndex.value;
  const active = !isEmptyMix(mix);
  const L = t().song;
  return (
    <div class="mix" ref={ref}>
      <button class={active ? 'active' : ''} onClick={() => setOpen(!open)} aria-expanded={open} title={L.mixTitle}>
        {L.mix}
      </button>
      {open && (
        <div class="mix-popover" role="dialog" aria-label={L.mixLabel}>
          <table>
            <tbody>
              {tracks.map((t, i) => (
                <tr key={i} class={audible(mix, i) ? '' : 'silent'}>
                  <td>
                    {t}
                    {kinds[i] && <span class="muted small"> · {kinds[i]}</span>}
                    {i === shown && <span class="muted small"> · {L.shown}</span>}
                  </td>
                  <td>
                    <button
                      class={`ms ${mix.mute.includes(i) ? 'active' : ''}`}
                      aria-pressed={mix.mute.includes(i)}
                      onClick={() => set({ ...mix, mute: toggleIn(mix.mute, i) })}
                      title={L.mute}
                    >
                      M
                    </button>
                    <button
                      class={`ms ${mix.solo.includes(i) ? 'active' : ''}`}
                      aria-pressed={mix.solo.includes(i)}
                      onClick={() => set({ ...mix, solo: toggleIn(mix.solo, i) })}
                      title={L.solo}
                    >
                      S
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div class="mix-actions">
            <button onClick={() => set({ mute: [shown], solo: [] })} title={L.playAlongTitle}>
              {L.playAlong}
            </button>
            <button onClick={() => set({ mute: [], solo: [shown] })}>{L.onlyThis}</button>
            <button disabled={!active} onClick={() => set({ mute: [], solo: [] })}>
              {L.reset}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Practice time of this visit. Counts while the tab plays; started by hand it also counts without
 * playback, e.g. when you play along from the tab without pressing Play.
 */
function PracticeClock({ p, manual, timer }: { p: TabPlayer; manual: { value: boolean }; timer: { current: PracticeTimer | null } }) {
  const [, tick] = useState(0);
  const on = manual.value;
  const counting = on || p.active.value;
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [counting]);
  const seconds = timer.current?.seconds ?? 0;
  const L = t().song;
  const title = on ? L.timerOnTitle : L.timerOffTitle;
  return (
    <button
      class={`practice-timer compact ${on ? 'running' : counting ? 'counting' : ''}`}
      aria-pressed={on}
      onClick={(e) => {
        manual.value = !manual.value;
        (e.currentTarget as HTMLButtonElement).blur();
      }}
      title={title}
    >
      <span class="timer-icon" aria-hidden="true">
        {on ? '❚❚' : '▶'}
      </span>
      {on ? L.timerOn : L.timer}
      <span class="timer-time">{formatClock(seconds)}</span>
    </button>
  );
}
