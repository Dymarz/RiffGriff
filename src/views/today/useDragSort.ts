// Sorting a list by dragging its rows: with the mouse anywhere on a row, by touch only on its grip (so the
// list still scrolls). The order is only committed on release. Arrow keys on the grip do the same.
import { useEffect, useRef, useState } from 'preact/hooks';

export function useDragSort(ids: string[], commit: (ids: string[]) => void) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<{ id: string; order: string[] } | null>(null);
  const live = useRef({ drag, commit });
  live.current = { drag, commit };
  const id = drag?.id;

  useEffect(() => {
    if (!id) return;
    let y: number | null = null;
    const place = () => {
      const cur = live.current.drag;
      if (y === null || !list.current || !cur) return;
      const rows = ([...list.current.children] as HTMLElement[]).filter((r) => r.dataset.id !== id);
      const at = rows.filter((r) => {
        const b = r.getBoundingClientRect();
        return b.top + b.height / 2 < y!;
      }).length;
      const order = rows.map((r) => r.dataset.id!);
      order.splice(at, 0, id);
      if (order.join() !== cur.order.join()) setDrag({ id, order });
    };
    const onMove = (e: PointerEvent) => {
      y = e.clientY;
      place();
    };
    // Near the edge of the scrolling area the list moves along.
    const scroller = scrollParent(list.current);
    const timer = setInterval(() => {
      if (y === null || !scroller) return;
      const b = scroller.getBoundingClientRect();
      const step = y < b.top + 40 ? -10 : y > b.bottom - 40 ? 10 : 0;
      if (!step) return;
      scroller.scrollTop += step;
      place();
    }, 16);
    const onUp = () => {
      const cur = live.current.drag;
      setDrag(null);
      if (cur) live.current.commit(cur.order);
    };
    const onCancel = () => setDrag(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [id]);

  const row = (rowId: string) => ({
    'data-id': rowId,
    onPointerDown: (e: PointerEvent) => {
      const el = e.target as HTMLElement;
      const grip = el.closest('.tp-grip');
      if (e.button !== 0 || (!grip && (e.pointerType !== 'mouse' || el.closest('button, a, select, input, label')))) return;
      if (!grip) e.preventDefault(); // no text selection
      setDrag({ id: rowId, order: ids });
    },
  });
  const gripKey = (rowId: string) => (e: KeyboardEvent) => {
    const delta = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
    const i = ids.indexOf(rowId);
    const j = i + delta;
    if (!delta) return;
    e.preventDefault();
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    const grip = e.currentTarget as HTMLElement;
    commit(next);
    requestAnimationFrame(() => grip.focus()); // moving the row in the page drops the focus
  };
  return { list, order: drag?.order ?? ids, dragging: id, row, gripKey };
}

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el; p; p = p.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}
