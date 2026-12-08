// Bulk clean-up at the bottom of the library: unused tags and entries without a file.
import { useState } from 'preact/hooks';
import { mostlyOrphaned, removeSongs, removeTags, tagUsage } from '../../lib/library';
import { existingPaths, folder, library, mutate, orphans } from '../../lib/store';
import { t } from '../../lib/i18n';
import { dropFromFilter, managerOpen } from './state';
import { SelectAll, useSelection } from './Selection';

/** Remove tags from every entry, e.g. old folder names after reorganising. */
export function TagManager() {
  const usage = tagUsage(library.value, existingPaths.value);
  const [query, setQuery] = useState('');
  const { sel, set, toggle } = useSelection(usage.map((u) => u.tag));
  if (usage.length === 0) return null;
  const L = t().library;
  const unused = usage.filter((u) => u.songs === 0).map((u) => u.tag);
  const q = query.trim().toLowerCase();
  const shown = q ? usage.filter((u) => u.tag.toLowerCase().includes(q)) : usage;
  const remove = () => {
    const tags = [...sel];
    if (!confirm(L.confirmRemoveTags(tags.length))) return;
    mutate((lib) => removeTags(lib, tags));
    dropFromFilter(tags);
    set([]);
  };
  return (
    <details
      class="tag-manager cleanup"
      open={managerOpen.value}
      onToggle={(e) => (managerOpen.value = (e.target as HTMLDetailsElement).open)}
    >
      <summary>{L.tagManager(usage.length, unused.length)}</summary>
      <p class="muted">{L.tagManagerText}</p>
      <div class="cleanup-bar">
        <SelectAll keys={shown.map((u) => u.tag)} sel={sel} set={set} />
        <button disabled={unused.length === 0} onClick={() => set(unused)}>
          {L.selectUnused(unused.length)}
        </button>
        <input type="search" placeholder={L.findTag} value={query} onInput={(e) => setQuery((e.target as HTMLInputElement).value)} />
        <div class="spacer" />
        <button class="danger" disabled={sel.size === 0} onClick={remove}>
          {L.removeTags(sel.size)}
        </button>
      </div>
      <ul class="tag-check-list">
        {shown.map((u) => (
          <li key={u.tag}>
            <label>
              <input type="checkbox" checked={sel.has(u.tag)} onChange={() => toggle(u.tag)} />
              <span class={`tag ${u.songs === 0 ? 'unused' : ''}`}>{u.tag}</span>
              <span class="muted small">{u.songs === 0 ? L.unused : L.songCount(u.songs)}</span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function Orphans() {
  const list = orphans.value;
  const { sel, set, toggle } = useSelection(list);
  if (list.length === 0) return null;
  const L = t().library;
  const suspicious = mostlyOrphaned(list.length, Object.keys(library.value.songs).length);
  const remove = () => {
    const paths = [...sel];
    // Most entries orphaned: probably the wrong folder. Ask twice before deleting many.
    if (suspicious && paths.length > 1 && !confirm(L.confirmWrongFolder(folder.value?.name ?? ''))) return;
    const ok = paths.length === 1 ? confirm(L.confirmDelete(paths[0])) : confirm(L.confirmDeleteMany(paths.length));
    if (!ok) return;
    mutate((lib) => removeSongs(lib, paths));
    set([]);
  };
  return (
    <details class="orphans cleanup">
      <summary>{L.orphans(list.length)}</summary>
      <p class="muted">{L.orphansText}</p>
      {suspicious && <p class="notice warn">{L.wrongFolderHint(folder.value?.name ?? '')}</p>}
      <div class="cleanup-bar">
        <SelectAll keys={list} sel={sel} set={set} />
        <div class="spacer" />
        <button class="danger" disabled={sel.size === 0} onClick={remove}>
          {L.deleteSelected(sel.size)}
        </button>
      </div>
      <ul>
        {list.map((p) => (
          <li key={p}>
            <label>
              <input type="checkbox" checked={sel.has(p)} onChange={() => toggle(p)} />
              <code>{p}</code>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
