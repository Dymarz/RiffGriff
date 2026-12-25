// One line above the plan: the observation of the day (lib/observation.ts), or nothing.
import { useEffect } from 'preact/hooks';
import { keepObservation, observationOf, observationText, pickObservation } from '../../lib/observation';
import type { Plan } from '../../lib/plan';
import { updatePlan } from '../../lib/actions';
import { songHref } from '../../lib/router';
import { existingPaths, library } from '../../lib/store';

export function ObservationLine({ plan, day }: { plan: Plan; day: string }) {
  const lib = library.value;
  const existing = existingPaths.value;
  const chosen = !!plan.observed?.[day];
  // Chosen on the day's first look at the plan, then it stays.
  useEffect(() => {
    if (chosen) return;
    const o = pickObservation(library.value, plan.observed ?? {}, day, existing);
    if (o) updatePlan((p) => keepObservation(p, day, o));
  }, [day, chosen, existing]);
  const o = observationOf(lib, plan, day);
  if (!o) return null;
  const { subject, text } = observationText(lib, o);
  return (
    <a class="tp-observation" href={o.kind === 'mix' ? '#/history' : songHref(o.song)}>
      <b>{subject}:</b> {text}
    </a>
  );
}
