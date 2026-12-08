// Today: the practice planner. Overview on top (daily goal, this week's goals, how the last days
// went), today's plan below: a checklist that starts from your routine or from suggestions.
import { useState } from 'preact/hooks';
import { todayKey } from '../lib/library';
import { dayOf, minutesOn, planOf } from '../lib/plan';
import { library } from '../lib/store';
import { fmtDay } from './charts';
import { t } from '../lib/i18n';
import { GoalCard, WeekCard } from './today/Goals';
import { MoodCard, MoodDialog } from './today/Mood';
import { PlanCard } from './today/PlanCard';
import { PHONE, useMedia } from './hooks';

export function Today() {
  const lib = library.value;
  const plan = planOf(lib);
  const day = todayKey();
  const minutes = minutesOn(lib, day);
  const entry = dayOf(plan, day);
  const [rating, setRating] = useState(false);
  // Ask once how it went, as soon as the daily goal is reached.
  const ask = rating || (minutes >= plan.dailyGoal && !entry.asked);
  const phone = useMedia(PHONE);

  return (
    <div class="page today-plan">
      <div class="tp-head">
        <h1>{t().today.title}</h1>
        <span class="muted">{fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>
      {phone ? (
        // Phones: daily goal and plan first; the week folded, how it went at the end.
        <>
          <GoalCard plan={plan} minutes={minutes} day={day} />
          <PlanCard plan={plan} day={day} />
          <WeekCard plan={plan} day={day} collapsible />
          <MoodCard plan={plan} day={day} onRate={() => setRating(true)} />
        </>
      ) : (
        <>
          <div class="tp-overview">
            <GoalCard plan={plan} minutes={minutes} day={day} />
            <WeekCard plan={plan} day={day} />
            <MoodCard plan={plan} day={day} onRate={() => setRating(true)} />
          </div>
          <PlanCard plan={plan} day={day} />
        </>
      )}
      {ask && <MoodDialog plan={plan} day={day} minutes={minutes} close={() => setRating(false)} />}
    </div>
  );
}
