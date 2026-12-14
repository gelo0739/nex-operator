import { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import MainLayout from '../components/MainLayout';
import ConfirmDialog from '../components/ConfirmDialog';
import FareGuideFormModal from '../components/FareGuideFormModal';
import { useAuth } from '../context/AuthContext';
import useFareGuides from '../hooks/useFareGuides';
import {
  createFareGuide,
  deleteFareGuide,
  fareGuideSourceLabel,
  setFareGuideActive,
  swapFareGuideOrder,
  updateFareGuide,
} from '../utils/fareGuides';
import { formatDateTime } from '../utils/format';

const SOURCE_TONES = {
  operator: 'bg-blue-50 text-blue-700',
  ltfrb: 'bg-emerald-50 text-emerald-700',
  government: 'bg-amber-50 text-amber-800',
};

const ICON_BUTTON =
  'p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent';

export default function FareGuide() {
  const { user, busLine } = useAuth();
  const { guides, loading, error } = useFareGuides();
  const [form, setForm] = useState(null); // { guide: null | guide }
  const [deleting, setDeleting] = useState(null); // { guide, busy }
  const [pendingId, setPendingId] = useState(null); // hide/show/move in flight
  const [actionError, setActionError] = useState(null);

  const visibleCount = guides.filter((g) => g.active !== false).length;

  const handleSave = async ({ fields, image }) => {
    if (form.guide) {
      await updateFareGuide({ guide: form.guide, fields, image, uid: user.uid });
    } else {
      const order = guides.reduce((max, g) => Math.max(max, g.order ?? 0), 0) + 1;
      await createFareGuide({ fields, image, line: busLine, uid: user.uid, order });
    }
    setForm(null); // the live listener shows the change
  };

  const run = async (guideId, action) => {
    setActionError(null);
    setPendingId(guideId);
    try {
      await action();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async () => {
    setDeleting((prev) => ({ ...prev, busy: true }));
    try {
      await deleteFareGuide(deleting.guide);
      setDeleting(null);
    } catch (err) {
      setDeleting(null);
      setActionError(err.message);
    }
  };

  const addButton = (
    <button
      onClick={() => setForm({ guide: null })}
      disabled={!busLine}
      className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-60"
    >
      <Plus className="w-4 h-4" />
      Add Fare Guide
    </button>
  );

  return (
    <MainLayout
      pageTitle="Fare Guide"
      pageSubtitle="Fare charts commuters see in the NEX app — your own rates, LTFRB fare matrices and official advisories."
      headerAction={addButton}
    >
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-red-100 shadow-sm p-8 text-center max-w-3xl">
          <p className="text-sm font-semibold text-red-600">Couldn’t load fare guides</p>
          <p className="text-xs text-slate-500 mt-1">Check your connection and refresh the page.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-5">
            <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm p-5 w-40">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Shown in app</p>
              <p className="text-4xl font-black text-slate-950 tracking-tighter mt-1">{visibleCount}</p>
            </div>
            <div className="flex-1 min-w-[260px] max-w-xl rounded-2xl bg-blue-50 border border-blue-100 px-5 py-4 text-xs text-blue-800 leading-relaxed">
              Charts appear in the order below. Commuters’ phones save each photo for offline use and
              download it again only when you <strong>replace the photo</strong>. Hidden charts stay here but
              disappear from the app.
            </div>
          </div>

          {actionError && (
            <p className="max-w-5xl rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-xs font-medium text-red-700">
              {actionError}
            </p>
          )}

          {guides.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm p-10 text-center max-w-3xl">
              <div className="w-12 h-12 mx-auto mb-3 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center">
                <ReceiptText className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">No fare guides yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Click “Add Fare Guide” to upload a photo of your fare chart. Commuters see “No fare guides yet” until you do.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-4 max-w-5xl">
              {guides.map((guide, index) => {
                const hidden = guide.active === false;
                const canEdit = guide.line === busLine; // rules: operators manage their own line's charts
                const pending = pendingId === guide.id;
                const lockedTitle = canEdit ? undefined : `Added by the ${guide.line} line`;
                return (
                  <li
                    key={guide.id}
                    className={`bg-white rounded-2xl border border-slate-200/60 shadow-sm p-4 flex flex-col sm:flex-row gap-5 ${hidden ? 'opacity-70' : ''}`}
                  >
                    <a
                      href={guide.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      title="Open full size"
                      className="shrink-0 w-full sm:w-48 h-36 rounded-xl bg-slate-50 border border-slate-100 overflow-hidden flex items-center justify-center"
                    >
                      {guide.imageUrl ? (
                        <img src={guide.imageUrl} alt={guide.title} loading="lazy" className="w-full h-full object-cover object-top" />
                      ) : (
                        <ReceiptText className="w-8 h-8 text-slate-300" />
                      )}
                    </a>

                    <div className="min-w-0 flex-1 flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[11px] font-semibold rounded-full px-2.5 py-0.5 ${SOURCE_TONES[guide.source] ?? 'bg-slate-100 text-slate-700'}`}>
                          {fareGuideSourceLabel(guide.source)}
                        </span>
                        {hidden && (
                          <span className="flex items-center gap-1 text-[11px] font-semibold rounded-full px-2.5 py-0.5 bg-slate-100 text-slate-600">
                            <EyeOff className="w-3 h-3" />
                            Hidden from app
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-slate-950">{guide.title || 'Fare guide'}</p>
                      {guide.effectiveDate && (
                        <p className="text-xs font-semibold text-slate-600">Effective {guide.effectiveDate}</p>
                      )}
                      {guide.description && <p className="text-xs text-slate-600 line-clamp-3 whitespace-pre-line">{guide.description}</p>}
                      <p className="mt-auto pt-1 text-[11px] text-slate-400">Photo updated {formatDateTime(guide.updatedAt)}</p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          title="Move up"
                          aria-label="Move up"
                          disabled={!canEdit || index === 0 || pendingId !== null}
                          onClick={() => run(guide.id, () => swapFareGuideOrder(guide, guides[index - 1], user.uid))}
                          className={ICON_BUTTON}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Move down"
                          aria-label="Move down"
                          disabled={!canEdit || index === guides.length - 1 || pendingId !== null}
                          onClick={() => run(guide.id, () => swapFareGuideOrder(guide, guides[index + 1], user.uid))}
                          className={ICON_BUTTON}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          title={lockedTitle}
                          disabled={!canEdit || pending}
                          onClick={() => run(guide.id, () => setFareGuideActive(guide, hidden, user.uid))}
                          className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 px-3 py-2 bg-white hover:bg-slate-50 rounded-xl border border-slate-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {pending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : hidden ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                          {hidden ? 'Show' : 'Hide'}
                        </button>
                        <button
                          type="button"
                          title={lockedTitle}
                          disabled={!canEdit}
                          onClick={() => setForm({ guide })}
                          className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 px-3 py-2 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          title={lockedTitle ?? 'Delete'}
                          aria-label="Delete"
                          disabled={!canEdit}
                          onClick={() => setDeleting({ guide, busy: false })}
                          className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {form && <FareGuideFormModal guide={form.guide} onSave={handleSave} onClose={() => setForm(null)} />}

      {deleting && (
        <ConfirmDialog
          title={`Delete “${deleting.guide.title || 'Fare guide'}”?`}
          message="The chart and its photo are removed and disappear from commuters’ apps. To take it down only for a while, use Hide instead."
          confirmLabel={deleting.busy ? 'Deleting…' : 'Delete Fare Guide'}
          onConfirm={deleting.busy ? () => {} : handleDelete}
          onCancel={() => !deleting.busy && setDeleting(null)}
        />
      )}
    </MainLayout>
  );
}
