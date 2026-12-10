// Song view for tabs: the score with player, sections panel, notes and tempo trainer. Parts of it are in song/.
import { effect, signal } from '@preact/signals';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { displayTitle, updateSong, type LastPractice } from '../lib/library';
import { normalizeGuitarSound, normalizeMix } from '../lib/mix';
import { TEMPO_STEP, TabPlayer } from '../lib/player';
import { localIso } from '../lib/practice';
import { confirmClean, creditLoop, sectionLabel, sectionsInLoop } from '../lib/sections';
import { files, library, mutate } from '../lib/store';
import { patchSong, setSections } from '../lib/actions';
import { PHONE, useMedia, usePracticeTimer, useShortcuts } from './hooks';
import { showToast } from '../lib/toast';
import { StatusSelect } from './common';
import { SectionBar, SectionsPanel } from './Sections';
import { ChordIcon } from './Logo';
import { TrainerPanel } from './Trainer';
import { PlanNudge } from './PlanNudge';
import { t } from '../lib/i18n';
import { Controls } from './song/Controls';
import { SoundMenu } from './song/Sound';
import { NotationViewSwitch } from './song/NotationView';
import { KeysHelp, PanelNav, PanelRail, type PanelTab } from './song/SidePanel';
import { loadLoopGap, saveLoopGap } from './song/loopGap';
import { PracticeClock } from './song/PracticeClock';
import { PhonePlayer, ScoreTools } from './song/PhonePlayer';
import { useFocusMode } from './song/focusMode';
import { FocusBar, FocusToggle } from './song/FocusBar';
import { loadScoreScale } from './song/scoreScale';

export function SongView({ path, sectionId }: { path: string; sectionId?: string }) {
  const song = library.value.songs[path];
  const file = files.value.get(path);
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<TabPlayer | null>(null);
  // The side panel starts open only for songs with sections; without them it stays folded.
  const hasSections = () => (library.peek().songs[path]?.sections?.length ?? 0) > 0;
  const [showPanel, setShowPanel] = useState(hasSections);
  useEffect(() => setShowPanel(hasSections()), [path]);
  const [panelTab, setPanelTab] = useState<PanelTab>('sections');
  const [keysOpen, setKeysOpen] = useState(false);
  const [showTrainer, setShowTrainer] = useState(false);
  // The track picker sits next to Play while the control bar has room for it, else next to the title.
  const [trackInBar, setTrackInBar] = useState(true);
  // Practice time also counts without playback once the timer is started by hand (playing along).
  const manual = useMemo(() => signal(false), [path]);
  // A new visit (and session) when the song, its file or the section it was opened at changes.
  const timer = usePracticeTimer(path, file, sectionId);
  const phone = useMedia(PHONE);
  const [focus, setFocus] = useFocusMode(phone);

  useEffect(() => {
    if (!file || !hostRef.current || !scrollRef.current) return;
    const p = new TabPlayer(hostRef.current, scrollRef.current, phone ? loadScoreScale() : 1);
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

    setPlayer(p);
    return () => {
      cancelled = true;
      disposeLast();
      disposeTimer();
      disposeTempo();
      disposeCredit();
      disposeGap();
      p.destroy();
      setPlayer(null);
      manual.value = false;
    };
  }, [path, file, sectionId, manual, timer]);
  // Turning the phone (or resizing the window) across the phone width: its zoom, or 100 % on a computer.
  useEffect(() => player?.setScale(phone ? loadScoreScale() : 1), [player, phone]);

  // "✓ Clean": you played the loop (or the song) cleanly at the current tempo.
  const onClean = () => {
    if (!player) return;
    const tempo = player.tempo.peek();
    const loop = player.loopEnabled.peek() ? player.loop.peek() : null;
    timer.noteClean(tempo);
    const list = library.peek().songs[path]?.sections ?? [];
    const covered = loop ? list.filter((s) => sectionsInLoop(list, loop).includes(s.id)) : [];
    if (loop && covered.length) setSections(path, (l) => confirmClean(l, loop, tempo, localIso(new Date())));
    showToast(
      covered.length ? t().song.cleanSections(tempo, covered.map(sectionLabel).join(', ')) : t().song.cleanSession(tempo),
      'info',
      3000,
    );
  };
  const planSeconds = useMemo(() => () => timer.seconds, [timer]);
  useShortcuts(
    player && {
      ' ': () => player.playPause(),
      l: () => player.setLoopEnabled(!player.loopEnabled.value),
      '+': () => player.setTempo(player.tempo.value + TEMPO_STEP),
      '-': () => player.setTempo(player.tempo.value - TEMPO_STEP),
      Escape: () => player.stop(),
      t: () => (manual.value = !manual.value),
      c: onClean,
      f: () => setFocus(!focus),
      '?': () => setKeysOpen(!keysOpen),
    },
  );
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

  // Sections and notes: the side panel on a computer, part of the player's drawer on a phone.
  const tabs = (
      <div class="tabs" role="tablist">
        <button role="tab" aria-selected={panelTab === 'sections'} class={panelTab === 'sections' ? 'active' : ''} onClick={() => setPanelTab('sections')}>
          <ChordIcon size={17} />
          {L.sections}{sections.length > 0 && <span class="count">{sections.length}</span>}
        </button>
        <button role="tab" aria-selected={panelTab === 'notes'} class={panelTab === 'notes' ? 'active' : ''} onClick={() => setPanelTab('notes')}>
          {L.notes}
        </button>
      </div>
  );
  const keys = (side: 'below' | 'left') => <KeysHelp open={keysOpen} setOpen={setKeysOpen} side={side} />;
  const panel = (
    <>
      {phone ? tabs : <PanelNav tabs={tabs} onFold={() => setShowPanel(false)} keys={keys('below')} />}
      {panelTab === 'sections' && player && <SectionsPanel p={player} path={path} sections={sections} />}
      {panelTab === 'notes' && (
        <label class="notes-field">
          <span class="sr-only">{L.notes}</span>
          <textarea
            value={song.notes}
            placeholder={L.notesPlaceholder}
            onChange={(e) => patchSong(path, { notes: (e.target as HTMLTextAreaElement).value })}
          />
        </label>
      )}
    </>
  );

  return (
    <div class={`song ${focus ? 'focus' : ''}`}>
      <PlanNudge path={path} seconds={planSeconds} />
      <div class="song-head">
        <a href="#/library" class="back" title={L.backToLibrary} aria-label={L.backToLibrary}>
          <span aria-hidden="true">←</span>
        </a>
        <div class="song-title">
          <h1>{displayTitle(path, song)}</h1>
          {song.artist && <span class="muted">{song.artist}</span>}
          {player && !phone && <SoundMenu p={player} path={path} />}
          {player && !phone && <NotationViewSwitch p={player} />}
        </div>
        {player && !phone && <PracticeClock p={player} manual={manual} timer={timer} />}
        <StatusSelect path={path} status={song.status} />
      </div>

      {player && !phone && !focus && (
        <Controls
          p={player}
          path={path}
          trainerOpen={showTrainer}
          toggleTrainer={() => setShowTrainer(!showTrainer)}
          trackInBar={trackInBar}
          setTrackInBar={setTrackInBar}
          desktop
        />
      )}
      {player && showTrainer && <TrainerPanel p={player} path={path} />}
      {/* Without sections the bar stays away; ✓ Clean is still key C (and in the drawer on a phone). */}
      {player && sections.length > 0 && <SectionBar p={player} sections={sections} onClean={phone ? null : onClean} />}

      <div class="song-body">
        <div class="score-scroll" ref={scrollRef}>
          {player?.loading.value && <div class="overlay">{L.loadingTab}</div>}
          {player?.error.value && <div class="notice error">{L.error(player.error.value)}</div>}
          <div ref={hostRef} class="score" />
        </div>
        {player && phone && <ScoreTools p={player} focus={focus} setFocus={setFocus} />}
        {player && !phone && !focus && <FocusToggle focus={focus} setFocus={setFocus} />}
        {player && !phone && focus && (
          <FocusBar p={player} sections={sections} onClean={onClean} exit={() => setFocus(false)} />
        )}
        {showPanel && !phone && !focus && (
          <aside class="notes">{panel}</aside>
        )}
        {!showPanel && !phone && !focus && (
          <PanelRail
            count={sections.length}
            hasNotes={!!song.notes?.trim()}
            openAt={(tab) => {
              setPanelTab(tab);
              setShowPanel(true);
            }}
            keys={keys('left')}
          />
        )}
      </div>
      {player && phone && (
        <PhonePlayer
          p={player}
          path={path}
          manual={manual}
          timer={timer}
          trainerOpen={showTrainer}
          toggleTrainer={() => setShowTrainer(!showTrainer)}
          trackInBar={trackInBar}
          setTrackInBar={setTrackInBar}
          onClean={onClean}
          panel={<div class="notes phone-notes">{panel}</div>}
        />
      )}
    </div>
  );
}
