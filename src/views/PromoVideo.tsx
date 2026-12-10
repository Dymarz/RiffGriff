// The promo video on the start page (public/video/, rendered by scripts/promo/): a thumbnail next to the Why
// text on a computer, a card on the phone's start screen. Both open it in a modal <dialog> and only then load
// it (preload none): visitors who never start it download nothing but the small poster.
import { useRef } from 'preact/hooks';
import { t } from '../lib/i18n';

/** 16:9 for a computer, 9:16 for a phone (the same ad, laid out for each). */
type Format = 'wide' | 'tall';

const src = (f: Format) => `video/riffgriff-${f}.mp4`;
const poster = (f: Format) => `video/poster-${f}.webp`;
/** Shown on the thumbnail (the video is 58.9 s long). */
const DURATION = '0:59';

/** The dialog that plays the video; `open()` shows it and starts playing (a click, so sound is allowed). */
function usePlayer(format: Format) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const open = () => {
    dialog.current?.showModal();
    void video.current?.play().catch(() => {
      /* autoplay refused: the controls are there */
    });
  };
  const close = () => dialog.current?.close();
  const L = t().video;
  const player = (
    <dialog
      ref={dialog}
      class={`video-dialog video-${format}`}
      aria-label={L.label}
      // Esc, Android's back gesture and close() all end here: stop the sound and start from 0 next time.
      onClose={() => {
        const v = video.current;
        if (v) {
          v.pause();
          v.currentTime = 0;
        }
      }}
      // A click on the dark backdrop lands on the dialog itself.
      onClick={(e) => e.target === dialog.current && close()}
    >
      <button class="icon video-close" aria-label={L.close} title={L.close} onClick={close}>
        ✕
      </button>
      <video ref={video} src={src(format)} poster={poster(format)} preload="none" controls playsInline />
    </dialog>
  );
  return { open, player };
}

const PlayMark = () => <span class="video-play" aria-hidden="true" />;

/** Computer: a thumbnail beside the Why page's title and lead. */
export function VideoThumb() {
  const { open, player } = usePlayer('wide');
  const L = t().video;
  return (
    <div class="video-thumb-box">
      <button class="video-thumb" onClick={open} aria-label={L.watch}>
        <img src={poster('wide')} alt="" width={760} height={428} />
        <PlayMark />
        <span class="video-dur">{DURATION}</span>
      </button>
      <p class="video-caption">{L.watch}</p>
      {player}
    </div>
  );
}

/** Phone start screen: a card above the Why and Guide tiles; plays the tall video full screen. */
export function VideoCard() {
  const { open, player } = usePlayer('tall');
  const L = t().video;
  return (
    <>
      <button class="video-card" onClick={open}>
        <span class="video-card-thumb">
          <img src={poster('tall')} alt="" width={180} height={320} />
          <PlayMark />
        </span>
        <span class="video-card-text">
          <span class="tile-title">{L.cardTitle}</span>
          <span class="tile-sub">{L.cardSub}</span>
        </span>
      </button>
      {player}
    </>
  );
}
