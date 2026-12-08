// How practice went: a face per day, the card on Today and the question once the daily goal is reached.
import { useState } from 'preact/hooks';
import { moodLabel, MOODS, dayOf, setDay, weekMoods, type Mood, type Plan } from '../../lib/plan';
import { updatePlan } from '../../lib/actions';
import { fmtDay } from '../charts';
import { t } from '../../lib/i18n';

export function Face({ mood, size = 26 }: { mood?: Mood; size?: number }) {
  const mouth = { good: 'M8 15.5 Q13 20 18 15.5', ok: 'M8.5 16.5 L17.5 16.5', tough: 'M8 18 Q13 13.5 18 18' };
  return (
    <svg class={`face ${mood ?? 'none'}`} viewBox="0 0 26 26" width={size} height={size} aria-hidden="true">
      <circle class="face-bg" cx="13" cy="13" r="12" />
      {mood && (
        <>
          <circle class="face-eye" cx="9" cy="10" r="1.6" />
          <circle class="face-eye" cx="17" cy="10" r="1.6" />
          <path class="face-mouth" d={mouth[mood]} />
        </>
      )}
    </svg>
  );
}

export function MoodCard({ plan, day, onRate }: { plan: Plan; day: string; onRate: () => void }) {
  const week = weekMoods(plan, day);
  const entry = dayOf(plan, day);
  const L = t().today;
  return (
    <section class="card tp-mood">
      <div class="card-head">
        <h2>{L.howItWent}</h2>
        <button class="small" onClick={onRate}>
          {entry.mood ? L.change : L.rateToday}
        </button>
      </div>
      <div class="tp-moods">
        {week.map((w) => (
          <div key={w.day} class={w.day === day ? 'today' : ''} title={w.mood ? `${fmtDay(w.day)}: ${moodLabel(w.mood)}${plan.days[w.day]?.note ? ` · ${plan.days[w.day]?.note}` : ''}` : fmtDay(w.day)}>
            <Face mood={w.mood} />
            <span>{fmtDay(w.day, { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
      {entry.note ? <p class="small tp-note">“{entry.note}”</p> : <p class="muted small tp-note">{L.moodHint}</p>}
    </section>
  );
}

export function MoodDialog({ plan, day, minutes, close }: { plan: Plan; day: string; minutes: number; close: () => void }) {
  const entry = dayOf(plan, day);
  const [mood, setMood] = useState<Mood | undefined>(entry.mood);
  const [note, setNote] = useState(entry.note ?? '');
  const done = (save: boolean) => {
    updatePlan((p) => setDay(p, day, save ? { mood, note: note.trim() || undefined, asked: true } : { asked: true }));
    close();
  };
  const reached = minutes >= plan.dailyGoal;
  const L = t().today;
  return (
    <div class="modal-backdrop" onClick={(e) => e.target === e.currentTarget && done(false)}>
      <div class="modal mood-dialog" role="dialog" aria-modal="true" aria-labelledby="mood-title">
        <h2 id="mood-title">{reached ? L.goalReached(minutes) : L.howDidTodayGo}</h2>
        {reached && <p class="muted">{L.howDidItGo}</p>}
        <div class="mood-pick" role="radiogroup" aria-label={L.howItWent}>
          {MOODS.map((m) => (
            <button key={m} role="radio" aria-checked={mood === m} class={mood === m ? 'sel' : ''} onClick={() => setMood(m)}>
              <Face mood={m} size={40} />
              {moodLabel(m)}
            </button>
          ))}
        </div>
        <input value={note} placeholder={L.notePlaceholder} aria-label={L.note} onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
        <div class="modal-actions">
          <button onClick={() => done(false)}>{L.skip}</button>
          <button class="primary" disabled={!mood} onClick={() => done(true)}>
            {L.save}
          </button>
        </div>
      </div>
    </div>
  );
}
