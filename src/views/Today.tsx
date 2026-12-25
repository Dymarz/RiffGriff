// Plan: the observation of the day, then today's plan: a checklist that starts from a routine or from suggestions,
// or the preparation of a gig.
import { todayKey } from '../lib/library';
import { planOf } from '../lib/plan';
import { library } from '../lib/store';
import { fmtDay } from './charts';
import { t } from '../lib/i18n';
import { ObservationLine } from './today/ObservationLine';
import { PlanCard } from './today/PlanCard';

export function Today() {
  const plan = planOf(library.value);
  const day = todayKey();
  return (
    <div class="page today-plan">
      <div class="tp-head">
        <h1>{t().today.title}</h1>
        <span class="muted">{fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>
      <ObservationLine plan={plan} day={day} />
      <PlanCard plan={plan} day={day} />
    </div>
  );
}
