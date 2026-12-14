import { AlertTriangle, Trash2, X } from 'lucide-react';

/**
 * Strip above a table: "N selected · Clear" and a red "Delete selected"
 * button while rows are selected, plus the last delete's error (which can
 * outlive the selection, e.g. after a single delete from a pop-up).
 */
export default function SelectionBar({ count, noun = 'item', pluralNoun = `${noun}s`, onClear, onDelete, error, onDismissError }) {
  if (count === 0 && !error) return null;
  return (
    <div className="flex flex-col gap-3">
      {count > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
          <p className="text-sm text-slate-700">
            <span className="font-bold text-slate-950">{count}</span> {count === 1 ? noun : pluralNoun} selected
          </p>
          <button onClick={onClear} className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer">
            Clear
          </button>
          <button
            onClick={onDelete}
            className="ml-auto flex items-center gap-2 text-xs font-semibold text-white px-5 py-2.5 bg-red-600 hover:bg-red-700 rounded-xl shadow-lg shadow-red-600/30 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Delete selected
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-xs font-medium text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-px" />
          <span className="flex-1">{error}</span>
          <button onClick={onDismissError} aria-label="Dismiss" className="text-red-400 hover:text-red-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

