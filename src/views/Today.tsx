// Today: the practice planner. Overview on top (daily goal, this week's goals, how the last days
// went), today's plan below: a checklist that starts from your routine or from suggestions.
import { useState } from 'preact/hooks';
import { allTags, displayTitle, today as todayKey } from '../lib/library';
import {
  GOAL_CHOICES,
  ITEM_MINUTES,
  MOOD_LABEL,
  MOODS,
  defaultGoalLabel,
  dayOf,
  editToday,
  goalDaysThisWeek,
  goalHow,
  goalProgress,
  itemDetail,
  itemTitle,
  itemsFor,
  minutesOn,
  moveItem,
  newId,
  nextItem,
  planOf,
  setDay,
  suggestItems,
  tick,
  toggleDone,
  weekMoods,
  withPlan,
  type Mood,
  type Plan,
  type PlanItem,
  type WeekGoal,
  type WeekGoalKind,
} from '../lib/plan';
import { existingPaths, library, mutate, songHref } from '../lib/store';
import { fmtDay } from './charts';

const updatePlan = (fn: (p: Plan) => Plan) => mutate((lib) => withPlan(lib, fn));

export function Today() {
  const lib = library.value;
  const plan = planOf(lib);
  const day = todayKey();
  const minutes = minutesOn(lib, day);
  const entry = dayOf(plan, day);
  const [rating, setRating] = useState(false);
  // Ask once how it went, as soon as the daily goal is reached.
  const ask = rating || (minutes >= plan.dailyGoal && !entry.asked);

  return (
    <div class="page today-plan">
      <div class="tp-head">
        <h1>Today</h1>
        <span class="muted">{fmtDay(day, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>
      <div class="tp-overview">
        <GoalCard plan={plan} minutes={minutes} day={day} />
        <WeekCard plan={plan} day={day} />
        <MoodCard plan={plan} day={day} onRate={() => setRating(true)} />
      </div>
      <PlanCard plan={plan} day={day} />
      {ask && <MoodDialog plan={plan} day={day} minutes={minutes} close={() => setRating(false)} />}
    </div>
  );
}

// ---------------------------------------------------------------- overview

function Ring({ value, goal, size }: { value: number; goal: number; size: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, goal ? value / goal : 0);
  return (
    <div class={`ring ${frac >= 1 ? 'full' : ''}`} style={{ '--s': `${size}px` }} role="img" aria-label={`${value} of ${goal} minutes today`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle class="ring-bg" cx="60" cy="60" r={r} />
        <circle class="ring-fg" cx="60" cy="60" r={r} stroke-dasharray={`${c * frac} ${c}`} />
      </svg>
      <div class="ring-label">
        <b>
          {value}/{goal}
        </b>
        <span>min today</span>
      </div>
    </div>
  );
}

function GoalCard({ plan, minutes, day }: { plan: Plan; minutes: number; day: string }) {
  const left = plan.dailyGoal - minutes;
  const days = goalDaysThisWeek(library.value, day, plan.dailyGoal);
  return (
    <section class="card tp-goal">
      <Ring value={minutes} goal={plan.dailyGoal} size={110} />
      <div>
        <h2>Daily goal</h2>
        <p class="muted small">
          {left > 0 ? `${left} min to go` : 'Reached for today'}
          <br />
          Reached {days} {days === 1 ? 'day' : 'days'} this week
        </p>
        <label class="small muted tp-goal-pick">
          Goal
          <select
            value={plan.dailyGoal}
            onChange={(e) => {
              const v = Number((e.target as HTMLSelectElement).value);
              updatePlan((p) => ({ ...p, dailyGoal: v }));
            }}
          >
            {[...new Set([...GOAL_CHOICES, plan.dailyGoal])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
}

function WeekCard({ plan, day }: { plan: Plan; day: string }) {
  const [editing, setEditing] = useState(false);
  const lib = library.value;
  return (
    <section class="card tp-week">
      <div class="card-head">
        <h2>This week</h2>
        <button class="small" onClick={() => setEditing(!editing)}>
          {editing ? 'Done' : plan.weekGoals.length ? 'Edit' : '+ Goal'}
        </button>
      </div>
      {plan.weekGoals.length === 0 && !editing && (
        <p class="muted small">Weekly goals, e.g. “Classical: 2 songs” or “1 solo”. They count by themselves or you tick them off.</p>
      )}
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
                    aria-label={full ? `Untick ${g.label}` : `Tick ${g.label}`}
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
                  <button class="icon danger" aria-label={`Remove goal ${g.label}`} onClick={() => updatePlan((p) => ({ ...p, weekGoals: p.weekGoals.filter((x) => x.id !== g.id) }))}>
                    ✕
                  </button>
                </span>
              )}
            </div>
          );
        })}
      </div>
      {editing && <GoalForm />}
    </section>
  );
}

function GoalForm() {
  const tags = allTags(library.value);
  const [kind, setKind] = useState<WeekGoalKind>('songs');
  const [tag, setTag] = useState('');
  const [match, setMatch] = useState('');
  const [count, setCount] = useState(2);
  const [label, setLabel] = useState('');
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
      <select value={kind} aria-label="Kind of goal" onChange={(e) => setKind((e.target as HTMLSelectElement).value as WeekGoalKind)}>
        <option value="songs">Songs practiced (5+ min)</option>
        <option value="sections">Sections confirmed ✓ Clean</option>
        <option value="manual">I tick it off myself</option>
      </select>
      {kind !== 'manual' && (
        <select value={tag} aria-label="Only songs with tag" onChange={(e) => setTag((e.target as HTMLSelectElement).value)}>
          <option value="">Any tag</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      )}
      {kind === 'sections' && (
        <input value={match} placeholder="Name contains, e.g. Solo" aria-label="Section name contains" onInput={(e) => setMatch((e.target as HTMLInputElement).value)} />
      )}
      <label class="inline small">
        ×
        <input type="number" min={1} max={50} value={count} aria-label="How many" onInput={(e) => setCount(Math.max(1, Math.min(50, Number((e.target as HTMLInputElement).value) || 1)))} />
      </label>
      <input value={label} placeholder={defaultGoalLabel(draft)} aria-label="Name (optional)" onInput={(e) => setLabel((e.target as HTMLInputElement).value)} />
      <button class="primary" type="submit">
        Add goal
      </button>
    </form>
  );
}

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

function MoodCard({ plan, day, onRate }: { plan: Plan; day: string; onRate: () => void }) {
  const week = weekMoods(plan, day);
  const entry = dayOf(plan, day);
  return (
    <section class="card tp-mood">
      <div class="card-head">
        <h2>How it went</h2>
        <button class="small" onClick={onRate}>
          {entry.mood ? 'Change' : 'Rate today'}
        </button>
      </div>
      <div class="tp-moods">
        {week.map((w) => (
          <div key={w.day} class={w.day === day ? 'today' : ''} title={w.mood ? `${fmtDay(w.day)}: ${MOOD_LABEL[w.mood]}${plan.days[w.day]?.note ? ` · ${plan.days[w.day]?.note}` : ''}` : fmtDay(w.day)}>
            <Face mood={w.mood} />
            <span>{fmtDay(w.day, { weekday: 'short' })}</span>
          </div>
        ))}
      </div>
      {entry.note ? <p class="small tp-note">“{entry.note}”</p> : <p class="muted small tp-note">Your rating of each practice day.</p>}
    </section>
  );
}

function MoodDialog({ plan, day, minutes, close }: { plan: Plan; day: string; minutes: number; close: () => void }) {
  const entry = dayOf(plan, day);
  const [mood, setMood] = useState<Mood | undefined>(entry.mood);
  const [note, setNote] = useState(entry.note ?? '');
  const done = (save: boolean) => {
    updatePlan((p) => setDay(p, day, save ? { mood, note: note.trim() || undefined, asked: true } : { asked: true }));
    close();
  };
  const reached = minutes >= plan.dailyGoal;
  return (
    <div class="modal-backdrop" onClick={(e) => e.target === e.currentTarget && done(false)}>
      <div class="modal mood-dialog" role="dialog" aria-modal="true" aria-labelledby="mood-title">
        <h2 id="mood-title">{reached ? `${minutes} minutes today, goal reached` : 'How did today go?'}</h2>
        {reached && <p class="muted">How did it go?</p>}
        <div class="mood-pick" role="radiogroup" aria-label="How it went">
          {MOODS.map((m) => (
            <button key={m} role="radio" aria-checked={mood === m} class={mood === m ? 'sel' : ''} onClick={() => setMood(m)}>
              <Face mood={m} size={40} />
              {MOOD_LABEL[m]}
            </button>
          ))}
        </div>
        <input value={note} placeholder="One line for later, e.g. “Verse finally clean at 85 %”" aria-label="Note" onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
        <div class="modal-actions">
          <button onClick={() => done(false)}>Skip</button>
          <button class="primary" disabled={!mood} onClick={() => done(true)}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- plan

function PlanCard({ plan, day }: { plan: Plan; day: string }) {
  const [editRoutine, setEditRoutine] = useState(false);
  const [adding, setAdding] = useState(false);
  const entry = dayOf(plan, day);
  const items = editRoutine ? plan.routine : itemsFor(plan, day);
  const done = editRoutine ? [] : (entry.done ?? []);
  const next = editRoutine ? null : nextItem(items, done);
  const ownList = entry.items !== undefined;

  const edit = (fn: (l: PlanItem[]) => PlanItem[]) =>
    updatePlan((p) => (editRoutine ? { ...p, routine: fn(p.routine) } : editToday(p, day, fn)));
  const suggest = (replace: boolean) =>
    updatePlan((p) =>
      editToday(p, day, (l) => {
        const base = replace ? [] : l;
        return [...base, ...suggestItems(library.value, p, day, existingPaths.value, base)];
      }),
    );

  return (
    <section class="card tp-plan">
      <div class="card-head">
        <h2>{editRoutine ? 'My routine' : 'Plan for today'}</h2>
        {editRoutine ? (
          <span class="muted small">Today starts from this list every day.</span>
        ) : (
          <div class="segmented" role="group" aria-label="Plan source">
            <button
              class={!ownList ? 'active' : ''}
              aria-pressed={!ownList}
              onClick={() => updatePlan((p) => setDay(p, day, { items: undefined }))}
              title="Start today from your routine"
            >
              My routine
            </button>
            <button class={ownList && items.length > 0 && items.every((i) => i.suggested) ? 'active' : ''} onClick={() => suggest(true)} title="A fresh plan from songs you are learning or refreshing">
              Suggest for me
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div class="empty tp-empty">
          {editRoutine ? (
            <p>Your routine is empty. Add the pieces and exercises you want to play every day.</p>
          ) : (
            <>
              <p>Nothing planned yet.</p>
              <p>
                Let the app suggest a plan from the songs you are learning, or build <b>your routine</b> once and start from it every day.
              </p>
            </>
          )}
        </div>
      ) : (
        <ol class="tp-list">
          {items.map((item, i) => (
            <PlanRow
              key={item.id}
              item={item}
              day={day}
              routine={editRoutine}
              done={done.includes(item.id)}
              now={next?.id === item.id}
              first={i === 0}
              last={i === items.length - 1}
              edit={edit}
            />
          ))}
        </ol>
      )}

      {adding && <AddForm close={() => setAdding(false)} add={(item) => edit((l) => [...l, item])} />}

      <div class="tp-actions">
        {!adding && <button onClick={() => setAdding(true)}>+ Add piece or exercise</button>}
        {!editRoutine && (
          <button onClick={() => suggest(false)} title="Add songs you are learning or refreshing until the daily goal is covered">
            ↻ Fill up with suggestions
          </button>
        )}
        {!editRoutine && ownList && items.length > 0 && (
          <button
            onClick={() =>
              confirm('Use today’s list as your routine from now on?') &&
              updatePlan((p) => ({ ...p, routine: itemsFor(p, day).map(({ suggested: _s, ...rest }) => rest) }))
            }
          >
            Save as my routine
          </button>
        )}
        <button
          class={editRoutine ? 'primary' : ''}
          onClick={() => {
            setEditRoutine(!editRoutine);
            setAdding(false);
          }}
        >
          {editRoutine ? 'Done' : 'Edit routine'}
        </button>
      </div>
      {!editRoutine && items.length > 0 && <p class="muted small tp-hint">Set a time on an item to get a gentle hint in the player when it is up.</p>}
    </section>
  );
}

function PlanRow({
  item,
  day,
  routine,
  done,
  now,
  first,
  last,
  edit,
}: {
  item: PlanItem;
  day: string;
  routine: boolean;
  done: boolean;
  now: boolean;
  first: boolean;
  last: boolean;
  edit: (fn: (l: PlanItem[]) => PlanItem[]) => void;
}) {
  const lib = library.value;
  const song = lib.songs[item.song];
  const missing = !song || !existingPaths.value.has(item.song);
  const tags = song?.tags.slice(0, 2) ?? [];
  const setMinutes = (v: string) => edit((l) => l.map((x) => (x.id === item.id ? { ...x, minutes: v ? Number(v) : undefined } : x)));
  return (
    <li class={`tp-item ${done ? 'done' : ''} ${now ? 'now' : ''} ${missing ? 'missing' : ''}`}>
      {routine ? (
        <span class="tp-move">
          <button class="icon" disabled={first} aria-label="Move up" onClick={() => edit((l) => moveItem(l, item.id, -1))}>
            ↑
          </button>
          <button class="icon" disabled={last} aria-label="Move down" onClick={() => edit((l) => moveItem(l, item.id, 1))}>
            ↓
          </button>
        </span>
      ) : (
        <button
          class={`tp-check ${done ? 'on' : ''}`}
          aria-label={done ? 'Mark as not done' : 'Mark as done'}
          aria-pressed={done}
          onClick={() => updatePlan((p) => toggleDone(p, day, item.id))}
        >
          {done ? '✓' : ''}
        </button>
      )}
      <span class="tp-main">
        <span class="tp-title">{itemTitle(lib, item)}</span>
        {tags.map((t) => (
          <span key={t} class="tp-tag">
            {t}
          </span>
        ))}
        {item.suggested && <span class="tp-tag auto">suggested</span>}
        <span class="tp-detail">{missing ? 'File not found in the folder' : itemDetail(lib, item, day)}</span>
      </span>
      <label class={`tp-minutes ${item.minutes ? 'set' : ''}`} title="Target time: a hint in the player when it is up">
        <span aria-hidden="true">◷</span>
        <select value={item.minutes ?? ''} aria-label="Target time" onChange={(e) => setMinutes((e.target as HTMLSelectElement).value)}>
          <option value="">+ time</option>
          {[...new Set([...ITEM_MINUTES, ...(item.minutes ? [item.minutes] : [])])].sort((a, b) => a - b).map((m) => (
            <option key={m} value={m}>
              {m} min
            </option>
          ))}
        </select>
      </label>
      {!routine && !missing && (
        <a class={`button tp-go ${now ? 'primary' : ''}`} href={songHref(item.song, item.sectionId, item.id)}>
          {done ? 'Again' : 'Practice ▶'}
        </a>
      )}
      <button class="icon tp-remove" aria-label={`Remove ${itemTitle(lib, item)}`} onClick={() => edit((l) => l.filter((x) => x.id !== item.id))}>
        ✕
      </button>
    </li>
  );
}

function AddForm({ add, close }: { add: (item: PlanItem) => void; close: () => void }) {
  const lib = library.value;
  const paths = [...existingPaths.value].filter((p) => lib.songs[p]).sort((a, b) => displayTitle(a, lib.songs[a]).localeCompare(displayTitle(b, lib.songs[b])));
  const [song, setSong] = useState(paths[0] ?? '');
  const [sectionId, setSectionId] = useState('');
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState('');
  const sections = lib.songs[song]?.sections ?? [];
  return (
    <form
      class="tp-form tp-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (!song) return;
        add({ id: newId(), song, ...(sectionId ? { sectionId } : {}), ...(note.trim() ? { note: note.trim() } : {}), ...(minutes ? { minutes: Number(minutes) } : {}) });
        setNote('');
        setSectionId('');
      }}
    >
      <select value={song} aria-label="Piece" onChange={(e) => (setSong((e.target as HTMLSelectElement).value), setSectionId(''))}>
        {paths.map((p) => (
          <option key={p} value={p}>
            {displayTitle(p, lib.songs[p])}
          </option>
        ))}
      </select>
      {sections.length > 0 && (
        <select value={sectionId} aria-label="Section" onChange={(e) => setSectionId((e.target as HTMLSelectElement).value)}>
          <option value="">Whole piece</option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || `Bars ${s.fromBar + 1}–${s.toBar + 1}`}
            </option>
          ))}
        </select>
      )}
      <input value={note} placeholder="Note, e.g. Warm-up" aria-label="Note" onInput={(e) => setNote((e.target as HTMLInputElement).value)} />
      <select value={minutes} aria-label="Target time" onChange={(e) => setMinutes((e.target as HTMLSelectElement).value)}>
        <option value="">No time</option>
        {ITEM_MINUTES.map((m) => (
          <option key={m} value={m}>
            {m} min
          </option>
        ))}
      </select>
      <button class="primary" type="submit" disabled={!song}>
        Add
      </button>
      <button type="button" onClick={close}>
        Close
      </button>
    </form>
  );
}
