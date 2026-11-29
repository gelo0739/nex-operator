import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, ReceiptText, Upload } from 'lucide-react';
import Modal from './Modal';
import {
  ACCEPTED_IMAGE_TYPES,
  DESCRIPTION_MAX,
  EFFECTIVE_DATE_MAX,
  FARE_GUIDE_SOURCES,
  TITLE_MAX,
  prepareChartImage,
} from '../utils/fareGuides';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 bg-slate-50/80 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all';
const LABEL_CLASS = 'block text-xs font-semibold text-slate-600 mb-1.5';

/**
 * Add / edit a fare guide. `guide` null = add (photo required). Editing keeps
 * the current photo unless a new one is picked. `onSave({ fields, image })`
 * returns a promise; a rejection's message is shown in the form.
 */
export default function FareGuideFormModal({ guide, onSave, onClose }) {
  const isEdit = Boolean(guide);
  const [fields, setFields] = useState(() => ({
    source: guide?.source ?? 'operator',
    title: guide?.title ?? '',
    effectiveDate: guide?.effectiveDate ?? '',
    description: guide?.description ?? '',
  }));
  const [image, setImage] = useState(null); // prepared Blob / File
  const [previewUrl, setPreviewUrl] = useState(null); // object URL of `image`
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);

  const set = (key) => (event) => setFields((prev) => ({ ...prev, [key]: event.target.value }));

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // picking the same file again still fires
    if (!file) return;
    setError(null);
    setPreparing(true);
    try {
      const prepared = await prepareChartImage(file);
      setImage(prepared);
      setPreviewUrl(URL.createObjectURL(prepared));
    } catch (err) {
      setError(err.message);
    } finally {
      setPreparing(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!fields.title.trim()) return setError('Give the fare guide a title.');
    if (!isEdit && !image) return setError('Add a photo of the fare chart.');
    setError(null);
    setSaving(true);
    try {
      await onSave({ fields, image });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  const shownImage = previewUrl ?? guide?.imageUrl ?? null;
  const busy = saving || preparing;
  const close = busy ? () => {} : onClose;

  return (
    <Modal
      icon={ReceiptText}
      title={isEdit ? 'Edit Fare Guide' : 'Add Fare Guide'}
      subtitle="Shown to commuters in the NEX app under Routes → Fare Guide."
      onClose={close}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 p-6 max-h-[75vh] overflow-y-auto">
        {error && (
          <p className="rounded-xl bg-red-50 border border-red-100 px-3.5 py-3 text-xs font-medium text-red-700">{error}</p>
        )}

        {/* Type */}
        <div>
          <span className={LABEL_CLASS}>Type</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {FARE_GUIDE_SOURCES.map((option) => {
              const selected = fields.source === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition-colors ${
                    selected ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-600/20' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="source"
                    value={option.value}
                    checked={selected}
                    onChange={set('source')}
                    className="sr-only"
                  />
                  <span className={`text-xs font-bold ${selected ? 'text-blue-700' : 'text-slate-900'}`}>{option.label}</span>
                  <span className="text-[11px] text-slate-500">{option.hint}</span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_200px] gap-4">
          <div>
            <label htmlFor="fg-title" className={LABEL_CLASS}>Title</label>
            <input
              id="fg-title"
              value={fields.title}
              onChange={set('title')}
              maxLength={TITLE_MAX}
              placeholder="e.g. Cavite – Batangas Ordinary Bus Fares"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="fg-effective" className={LABEL_CLASS}>Effective date <span className="font-normal text-slate-400">(optional)</span></label>
            <input
              id="fg-effective"
              value={fields.effectiveDate}
              onChange={set('effectiveDate')}
              maxLength={EFFECTIVE_DATE_MAX}
              placeholder="e.g. October 8, 2026"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label htmlFor="fg-description" className={LABEL_CLASS}>Description <span className="font-normal text-slate-400">(optional)</span></label>
          <textarea
            id="fg-description"
            value={fields.description}
            onChange={set('description')}
            maxLength={DESCRIPTION_MAX}
            rows={3}
            placeholder="e.g. LTFRB Memorandum Circular No. … — minimum fare for the first 5 km, plus per-km rate."
            className={`${INPUT_CLASS} resize-none`}
          />
          <p className="mt-1 text-right text-[11px] text-slate-400">{fields.description.length}/{DESCRIPTION_MAX}</p>
        </div>

        {/* Photo */}
        <div>
          <span className={LABEL_CLASS}>Fare chart photo</span>
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES.join(',')}
            onChange={handleFile}
            className="hidden"
          />
          {shownImage ? (
            <div className="flex flex-col gap-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden">
                <img src={shownImage} alt="Fare chart preview" className="w-full max-h-72 object-contain" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-500">
                  {previewUrl
                    ? isEdit
                      ? 'New photo — replaces the current one when you save. Phones download it again.'
                      : 'Make sure every fare is readable — commuters zoom in on this photo.'
                    : 'Current photo.'}
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                  className="shrink-0 flex items-center gap-2 text-xs font-semibold text-slate-700 px-4 py-2 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {preparing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  {isEdit ? 'Replace photo' : 'Choose another'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={busy}
              className="w-full flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 px-6 py-10 text-center transition-colors cursor-pointer disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                {preparing ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
              </div>
              <span className="text-sm font-semibold text-slate-900">{preparing ? 'Preparing photo…' : 'Choose a photo'}</span>
              <span className="text-[11px] text-slate-500">JPG, PNG or WebP. Large photos are resized for commuters’ phones.</span>
            </button>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="text-xs font-semibold text-slate-700 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Publish Fare Guide'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
