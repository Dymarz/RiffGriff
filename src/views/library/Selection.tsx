// Checkbox selection for the bulk clean-up lists.
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../lib/i18n';

/** Selection that forgets keys which are no longer in `keys`. */
export function useSelection(keys: string[]) {
  const [sel, setSel] = useState<Set<string>>(new Set());
  const live = new Set(keys.filter((k) => sel.has(k)));
  const toggle = (k: string) => {
    const next = new Set(live);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setSel(next);
  };
  return { sel: live, set: (ks: string[]) => setSel(new Set(ks)), toggle };
}

export function SelectAll({ keys, sel, set }: { keys: string[]; sel: Set<string>; set: (ks: string[]) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const some = keys.some((k) => sel.has(k));
  const all = keys.length > 0 && keys.every((k) => sel.has(k));
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = some && !all;
  });
  return (
    <label class="select-all">
      <input
        ref={ref}
        type="checkbox"
        checked={all}
        onChange={() => set(all ? [...sel].filter((k) => !keys.includes(k)) : [...new Set([...sel, ...keys])])}
      />
      {t().library.selectAll}
    </label>
  );
}
