// The gentle hint in the player when a plan item's target time is up. Never switches by itself.
import { useEffect, useState } from 'preact/hooks';
import { today as todayKey } from '../lib/library';
import { dayOf, itemTitle, itemsFor, planOf, toggleDone, withPlan } from '../lib/plan';
import { library, mutate, route, songHref } from '../lib/store';

/** `seconds` reads the practice time of this visit. Shown only when opened from today's plan. */
export function PlanNudge({ path, seconds }: { path: string; seconds: () => number }) {
  const r = route.value;
  const planId = r.name === 'song' ? r.plan : undefined;
  const lib = library.value;
  const day = todayKey();
  const plan = planOf(lib);
  const items = itemsFor(plan, day);
  const item = planId ? items.find((i) => i.id === planId && i.song === path) : undefined;
  const minutes = item?.minutes;
  const [state, setState] = useState<'waiting' | 'shown' | 'dismissed'>('waiting');

  useEffect(() => {
    if (!minutes || state !== 'waiting') return;
    const check = () => seconds() >= minutes * 60 && setState('shown');
    check();
    const id = setInterval(check, 2000);
    return () => clearInterval(id);
  }, [minutes, state, seconds]);

  if (!item || !minutes || state !== 'shown') return null;
  const done = dayOf(plan, day).done ?? [];
  const at = items.indexOf(item);
  const open = (i: (typeof items)[number]) => i.id !== item.id && !done.includes(i.id);
  const next = items.slice(at + 1).find(open) ?? items.slice(0, at).find(open) ?? null;

  const go = () => {
    if (!done.includes(item.id)) mutate((l) => withPlan(l, (p) => toggleDone(p, day, item.id)));
    location.hash = next ? songHref(next.song, next.sectionId, next.id) : '#/today';
  };
  return (
    <div class="plan-nudge" role="status">
      <span>
        ◷ <b>{minutes} min</b> on {itemTitle(lib, item)}.{' '}
        {next ? (
          <>
            Next: <b>{itemTitle(lib, next)}</b>
          </>
        ) : (
          'That was the last item on today’s plan.'
        )}
      </span>
      <button class="primary" onClick={go}>
        {next ? 'Next ▶' : 'Done ✓'}
      </button>
      <button onClick={() => setState('dismissed')}>Stay a bit</button>
    </div>
  );
}
