// Today's overview: the daily goal ring and this week's goals, with the form to add one.
import { useState } from 'preact/hooks';
import { allTags } from '../../lib/library';
import {
  GOAL_CHOICES,
  defaultGoalLabel,
  goalDaysThisWeek,
  goalHow,
  goalProgress,
  newId,
  tick,
  type Plan,
  type WeekGoal,
  type WeekGoalKind,
} from '../../lib/plan';
import { existingPaths, library } from '../../lib/store';
import { updatePlan, updatePlanUndoable } from '../../lib/actions';
import { t } from '../../lib/i18n';
import { Drawer } from '../Drawer';
import { PHONE, useMedia } from '../hooks';

export function Ring({ value, goal, size }: { value: number; goal: number; size: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, goal ? value / goal : 0);
  const L = t().today;
  return (
    <div class={`ring ${frac >= 1 ? 'full' : ''}`} style={{ '--s': `${size}px` }} role="img" aria-label={L.ringLabel(value, goal)}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="ring-bg" cx="60" cy="60" r={r} />
        <circle class="ring-fg" cx="60" cy="60" r={r} stroke-dasharray={`${c * frac} ${c}`} />
      </svg>
      <div class="ring-label">
        <b>
          {value}/{goal}
        </b>
        <span>{L.minToday}</span>
      </div>
    </div>
  );
}

export function GoalCard({ plan, minutes, day }: { plan: Plan; minutes: number; day: string }) {
  const left = plan.dailyGoal - minutes;
  const days = goalDaysThisWeek(library.value, day, plan.dailyGoal);
  const L = t().today;
  const phone = useMedia(PHONE);
  const [picking, setPicking] = useState(false);
  const choices = [...new Set([...GOAL_CHOICES, plan.dailyGoal])].sort((a, b) => a - b);
  // Phone: a smaller ring; tapping the card changes the goal (no select on the card).
  if (phone) {
    return (
      <section class="card tp-goal compact">
        <button class="tp-goal-button" onClick={() => setPicking(true)} aria-label={L.changeGoal}>
          <Ring value={minutes} goal={plan.dailyGoal} size={78} />
          <span>
            <h2>{L.dailyGoal}</h2>
            <span class="muted small">
              {left > 0 ? L.toGo(left) : L.reachedToday} · {L.reachedDays(days)}
            </span>
          </span>
        </button>
        {picking && (
          <Drawer label={L.changeGoal} onClose={() => setPicking(false)} class="tp-goal-drawer">
            <h2>{L.dailyGoal}</h2>
            <div class="chips">
              {choices.map((m) => (
                <button
                  key={m}
                  class={plan.dailyGoal === m ? 'active' : ''}
                  aria-pressed={plan.dailyGoal === m}
                  onClick={() => {
                    updatePlan((p) => ({ ...p, dailyGoal: m }));
                    setPicking(false);
                  }}
                >
                  {L.min(m)}
                </button>
              ))}
            </div>
          </Drawer>
        )}
      </section>
    );
  }
  return (
    <section class="card tp-goal">
      <Ring value={minutes} goal={plan.dailyGoal} size={110} />
      <div>
        <h2>{L.dailyGoal}</h2>
        <p class="muted small">
          {left > 0 ? L.toGo(left) : L.reachedToday}
          <br />
          {L.reachedDays(days)}
        </p>
        <label class="small muted tp-goal-pick">
          {L.goal}
          <select
            value={plan.dailyGoal}
            onChange={(e) => {
              const v = Number((e.target as HTMLSelectElement).value);
              updatePlan((p) => ({ ...p, dailyGoal: v }));
            }}
          >
            {choices.map((m) => (
              <option key={m} value={m}>
                {L.min(m)}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

/** This week's goals. `collapsible` (phones): starts folded to one line with how many goals are reached. */
export function WeekCard({ plan, day, collapsible = false }: { plan: Plan; day: string; collapsible?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(!collapsible);
  const lib = library.value;
  const L = t().today;
  const done = plan.weekGoals.filter((g) => goalProgress(lib, plan, g, day) >= g.count).length;
  return (
    <section class={`card tp-week ${open ? '' : 'folded'}`}>
      <div class="card-head">
        {collapsible ? (
          <button class="tp-fold" aria-expanded={open} onClick={() => setOpen(!open)}>
            <h2>{L.thisWeek}</h2>
            {plan.weekGoals.length > 0 && <span class="muted small">{L.weekSummary(done, plan.weekGoals.length)}</span>}
            <span class="tp-chevron" aria-hidden="true">
              {open ? '▴' : '▾'}
            </span>
          </button>
        ) : (
          <h2>{L.thisWeek}</h2>
        )}
        {open && (
          <button class="small" onClick={() => setEditing(!editing)}>
            {editing ? L.done : plan.weekGoals.length ? L.edit : L.addGoal}
          </button>
        )}
      </div>
      {open && plan.weekGoals.length === 0 && !editing && <p class="muted small">{L.weekEmpty}</p>}
      {open && (
      <div class="tp-goals">
        {plan.weekGoals.map((g) => {
          const n = goalProgress(lib, plan, g, day);
          const full = n >= g.count;
          return (
            <div key={g.id} class={`tp-wgoal ${full ? 'full' : ''}`} title={goalHow(g)}>
              <span>{g.label || defaultGoalLabel(g)}</span>
              {g.kind === 'manual' ? (
                <span class="tp-ticks">
                  {g.count > 1 && (
                    <span class="n">
                      {n}/{g.count}
                    </span>
                  )}
                  <button
                    class={`tp-check ${full ? 'on' : ''}`}
                    aria-label={full ? L.untick(g.label) : L.tick(g.label)}
                    onClick={() => updatePlan((p) => tick(p, g.id, day, full ? -1 : 1))}
                  >
                    {full ? '✓' : ''}
                  </button>
                </span>
              ) : (
                <span class="n">
                  {n}/{g.count}
                  {full && ' ✓'}
                </span>
              )}
              {g.kind !== 'manual' && (
                <div class="tp-bar">
                  <i style={{ width: `${Math.min(100, (100 * n) / g.count)}%` }} />
                </div>
              )}
              {editing && (
                <span class="tp-goal-edit">
                  <span class="muted small">{goalHow(g)}</span>
                  <button class="icon danger" aria-label={L.removeGoal(g.label)} onClick={() => updatePlanUndoable(L.removed(g.label), (p) => ({ ...p, weekGoals: p.weekGoals.filter((x) => x.id !== g.id) }))}>
                    ✕
                  </button>
                </span>
              )}
            </div>
          );
        })}
      </div>
      )}
      {open && editing && <GoalForm />}
    </section>
  );
}

export function GoalForm() {
  const tags = allTags(library.value, existingPaths.value);
  const [kind, setKind] = useState<WeekGoalKind>('songs');
  const [tag, setTag] = useState('');
  const [match, setMatch] = useState('');
  const [count, setCount] = useState(2);
  const [label, setLabel] = useState('');
  const L = t().today;
  const draft = { kind, count, ...(tag && kind !== 'manual' ? { tag } : {}), ...(match.trim() && kind === 'sections' ? { match: match.trim() } : {}) };
  const add = () => {
    const goal: WeekGoal = { id: newId(), label: label.trim() || defaultGoalLabel(draft), ...draft };
    updatePlan((p) => ({ ...p, weekGoals: [...p.weekGoals, goal] }));
    setLabel('');
    setMatch('');
  };
  return (
    <form
      class="tp-form"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <select value={kind} aria-label={L.kindLabel} onChange={(e) => setKind((e.target as HTMLSelectElement).value as WeekGoalKind)}>
        <option value="songs">{L.kind.songs}</option>
        <option value="sections">{L.kind.sections}</option>
        <option value="manual">{L.kind.manual}</option>
      </select>
      {kind !== 'manual' && (
        <select value={tag} aria-label={L.onlyTag} onChange={(e) => setTag((e.target as HTMLSelectElement).value)}>
          <option value="">{L.anyTag}</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      )}
      {kind === 'sections' && (
        <input value={match} placeholder={L.matchPlaceholder} aria-label={L.matchLabel} onInput={(e) => setMatch((e.target as HTMLInputElement).value)} />
      )}
      <label class="inline small">
        ×
        <input type="number" min={1} max={50} value={count} aria-label={L.howMany} onInput={(e) => setCount(Math.max(1, Math.min(50, Number((e.target as HTMLInputElement).value) || 1)))} />
      </label>
      <input value={label} placeholder={defaultGoalLabel(draft)} aria-label={L.nameOptional} onInput={(e) => setLabel((e.target as HTMLInputElement).value)} />
      <button class="primary" type="submit">
        {L.addGoalButton}
      </button>
    </form>
  );
}
