import { useState } from 'react';

const EMPTY = new Set();

/**
 * Checkbox selection of table rows by id. A new `resetKey` (filters, page,
 * reload) starts with nothing selected — the selection is stored with the key
 * it was made under, so no effect is needed to clear it.
 *
 * Returns { selectedIds (Set), count, isSelected(id), toggle(id), setAll(ids, on),
 * remove(ids), clear(), headerProps(rowIds) } — headerProps feeds the
 * "select all rows on screen" <SelectCheckbox>.
 */
export default function useRowSelection(resetKey) {
  const [state, setState] = useState({ key: resetKey, ids: EMPTY });
  const selectedIds = state.key === resetKey ? state.ids : EMPTY;

  const update = (fn) =>
    setState((prev) => {
      const base = prev.key === resetKey ? prev.ids : EMPTY;
      return { key: resetKey, ids: fn(new Set(base)) };
    });

  return {
    selectedIds,
    count: selectedIds.size,
    isSelected: (id) => selectedIds.has(id),
    toggle: (id) =>
      update((ids) => {
        if (ids.has(id)) ids.delete(id);
        else ids.add(id);
        return ids;
      }),
    setAll: (rowIds, on) =>
      update((ids) => {
        rowIds.forEach((id) => (on ? ids.add(id) : ids.delete(id)));
        return ids;
      }),
    remove: (rowIds) =>
      update((ids) => {
        rowIds.forEach((id) => ids.delete(id));
        return ids;
      }),
    clear: () => setState({ key: resetKey, ids: EMPTY }),
    headerProps: (rowIds) => {
      const selectedCount = rowIds.filter((id) => selectedIds.has(id)).length;
      return {
        checked: rowIds.length > 0 && selectedCount === rowIds.length,
        indeterminate: selectedCount > 0,
        disabled: rowIds.length === 0,
        onChange: (on) =>
          update((ids) => {
            rowIds.forEach((id) => (on ? ids.add(id) : ids.delete(id)));
            return ids;
          }),
      };
    },
  };
}
