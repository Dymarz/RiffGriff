import { afterEach, describe, expect, it, vi } from 'vitest';
import { hideToast, showToast, toast } from './toast';

describe('toast', () => {
  afterEach(() => vi.useRealTimers());

  it('disappears after its time, and a new one resets the timer', () => {
    vi.useFakeTimers();
    showToast('one', 'info', 1000);
    vi.advanceTimersByTime(800);
    showToast('two', 'warn', 1000);
    vi.advanceTimersByTime(800);
    expect(toast.value).toMatchObject({ text: 'two', kind: 'warn' });
    vi.advanceTimersByTime(300);
    expect(toast.value).toBeNull();
  });

  it('hideToast removes it at once and cancels the timer', () => {
    vi.useFakeTimers();
    showToast('one', 'info', 1000);
    hideToast();
    expect(toast.value).toBeNull();
    showToast('two', 'info', 5000);
    vi.advanceTimersByTime(1500);
    expect(toast.value?.text).toBe('two');
  });
});
