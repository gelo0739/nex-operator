import { useEffect, useRef } from 'react';

/** Table selection checkbox; `indeterminate` for a partly selected "select all". */
export default function SelectCheckbox({ checked, indeterminate = false, onChange, label, disabled = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      aria-label={label}
      disabled={disabled}
      className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 align-middle"
    />
  );
}

