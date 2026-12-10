// Focus mode: only the score (a phone) or the score with one slim bar (a computer).
import { useEffect, useState } from 'preact/hooks';

/**
 * On a phone (`fullScreen`), switching on also asks for full screen (Android Chrome hides its bars then), and
 * leaving full screen by the system's back gesture ends focus mode. A computer stays in its window (F11 is there).
 */
export function useFocusMode(fullScreen: boolean): [boolean, (on: boolean) => void] {
  const [focus, setFocusState] = useState(false);

  const setFocus = (next: boolean) => {
    setFocusState(next);
    if (next && fullScreen) void document.documentElement.requestFullscreen?.().catch(() => {});
    else if (!next && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };

  useEffect(() => {
    if (!focus || !fullScreen) return;
    // Ends focus mode only when full screen really ended; browsers without it keep it until the button.
    let wasFull = !!document.fullscreenElement;
    const handler = () => {
      const full = !!document.fullscreenElement;
      if (wasFull && !full) setFocusState(false);
      wasFull = full;
    };
    document.addEventListener('fullscreenchange', handler);
    return () => {
      document.removeEventListener('fullscreenchange', handler);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    };
  }, [focus, fullScreen]);

  return [focus, setFocus];
}
