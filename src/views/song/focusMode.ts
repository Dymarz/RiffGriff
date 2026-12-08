// Focus mode on a phone: only the score, in full screen where the browser allows it.
import { useEffect, useState } from 'preact/hooks';

/**
 * On while `allowed` (phone layout). Switching on asks for full screen (Android Chrome hides its bars then);
 * leaving full screen by the system's back gesture also ends focus mode.
 */
export function useFocusMode(allowed: boolean): [boolean, (on: boolean) => void] {
  const [focus, setFocusState] = useState(false);
  const on = focus && allowed;

  const setFocus = (next: boolean) => {
    setFocusState(next);
    if (next) void document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  };

  useEffect(() => {
    if (!on) return;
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
  }, [on]);

  return [on, setFocus];
}
