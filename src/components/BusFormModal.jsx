import { useState } from "react";
import {
  BusFront,
  Lock,
  Radio,
  Trash2,
  TriangleAlert,
  Wrench,
  X,
} from "lucide-react";

// Must match the `buses` rules in firestore.rules.
const BUS_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,19}$/;
const MAX_PLATE = 20;
const MAX_MODEL = 60;

/**
 * Add / edit form for a Firestore `buses` doc. `mode` is "add" or "edit".
 * In edit mode the bus number is read-only — trips and live tracking
 * (RTDB activeBuses/{busNumber}) are keyed on it. The bus line is always the
 * operator's line. `onSave(data)` is async; an Error with `field` set is shown
 * next to that field, any other error above the buttons.
 * In edit mode the Status box also sets the bus unavailable / available:
 * `unavailable` is its RTDB unavailableBuses entry (or null), and
 * `onChangeStatus('unavailable' | 'available')` opens the confirm.
 */
export default function BusFormModal({
  mode,
  bus,
  isActive,
  unavailable,
  line,
  onSave,
  onDelete,
  onChangeStatus,
  onClose,
}) {
  const isEdit = mode === "edit";
  const [form, setForm] = useState({
    busNumber: bus?.busNumber ?? "",
    plateNumber: bus?.plateNumber ?? "",
    model: bus?.model ?? "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const updateField = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const cleaned = {
      busNumber: form.busNumber.trim().toUpperCase().replace(/\s+/g, "-"),
      plateNumber: form.plateNumber.trim().toUpperCase(),
      model: form.model.trim(),
    };
    const nextErrors = {};
    if (!isEdit && !BUS_NUMBER_PATTERN.test(cleaned.busNumber)) {
      nextErrors.busNumber =
        "2–20 characters: letters, numbers and dashes (e.g. BUS-004).";
    }
    if (cleaned.plateNumber.length > MAX_PLATE) {
      nextErrors.plateNumber = `At most ${MAX_PLATE} characters.`;
    }
    if (cleaned.model.length > MAX_MODEL) {
      nextErrors.model = `At most ${MAX_MODEL} characters.`;
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(cleaned);
    } catch (err) {
      if (err.field) setErrors({ [err.field]: err.message });
      else setError(err.message || "Failed to save bus details");
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
      {/* Modal Container: Height capped at 90vh */}
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-100">
        {/* Fixed Header */}
        <div className="p-6 pb-4 flex items-start justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <BusFront className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {mode === "add" ? "Add New Bus" : `Edit ${bus?.busNumber}`}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === "add"
                  ? "Register a vehicle to your fleet."
                  : "Update this vehicle’s details."}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-6 space-y-4"
        >
          {error && (
            <div className="p-3 text-xs font-semibold bg-rose-50 text-rose-600 rounded-xl">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Bus ID / Number
              </label>
              <input
                type="text"
                required
                disabled={mode === "edit"}
                value={form.busNumber}
                onChange={updateField("busNumber")}
                placeholder="e.g. BUS-001"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 disabled:opacity-60 disabled:bg-slate-100"
              />
              {errors.busNumber && (
                <p className="text-xs text-red-600 mt-1">{errors.busNumber}</p>
              )}
              {mode === "edit" && (
                <p className="text-[10px] text-slate-400 mt-1">
                  Can't be changed — trips and live tracking use it.
                </p>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Plate Number
              </label>
              <input
                type="text"
                required
                value={form.plateNumber}
                onChange={updateField("plateNumber")}
                placeholder="e.g. ABC 1234"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
              {errors.plateNumber && (
                <p className="text-xs text-red-600 mt-1">{errors.plateNumber}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Model
            </label>
            <input
              type="text"
              required
              value={form.model}
              onChange={updateField("model")}
              placeholder="e.g. Hino / Yutong"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
            {errors.model && (
              <p className="text-xs text-red-600 mt-1">{errors.model}</p>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Bus Line
            </label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-600">
              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="font-semibold">{line || "Default Line"}</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">
              Buses are added to your account's bus line.
            </p>
          </div>

          {isEdit && (
            <div
              className={`flex flex-col gap-3 rounded-xl border px-4 py-3 ${
                unavailable
                  ? "bg-red-50/60 border-red-100"
                  : "bg-slate-50 border-slate-100"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3">
                {unavailable ? (
                  <TriangleAlert className="w-4 h-4 text-red-500 shrink-0" />
                ) : (
                  <Radio className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <p className="flex-1 text-xs text-slate-500">
                  {unavailable
                    ? unavailable.source === "operator"
                      ? "Out of service — set unavailable by an operator. No trips can start until it’s marked available."
                      : "Out of service — reported unavailable by a conductor. No trips can start until it’s marked available."
                    : isActive
                      ? "On a route right now. To take it out of service, its conductor marks it unavailable from the NEX app."
                      : "Active / Inactive is set automatically from live tracking."}
                </p>
                <span
                  className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                    unavailable
                      ? "bg-red-50 text-red-700"
                      : isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-orange-50 text-orange-600"
                  }`}
                >
                  {unavailable ? "Unavailable" : isActive ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="flex justify-end">
                {unavailable ? (
                  <button
                    type="button"
                    onClick={() => onChangeStatus("available")}
                    disabled={saving}
                    className="flex items-center gap-2 text-xs font-semibold text-emerald-700 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Mark as Available
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChangeStatus("unavailable")}
                    disabled={saving || isActive}
                    title={
                      isActive
                        ? "It’s on a route — its conductor marks it unavailable from the NEX app"
                        : undefined
                    }
                    className="flex items-center gap-2 text-xs font-semibold text-red-700 px-4 py-2 bg-red-50 hover:bg-red-100 border border-red-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <TriangleAlert className="w-3.5 h-3.5" />
                    Mark as Unavailable
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Sticky Actions Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100 mt-6 shrink-0">
            {mode === "edit" ? (
              <button
                type="button"
                onClick={onDelete}
                className="flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-2 rounded-xl transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete Bus
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-600 hover:bg-slate-100 px-4 py-2.5 rounded-xl border border-slate-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 px-5 py-2.5 rounded-xl shadow-md shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-60"
              >
                {saving
                  ? "Saving…"
                  : mode === "add"
                    ? "Add Bus"
                    : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
