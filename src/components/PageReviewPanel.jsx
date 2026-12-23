import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, LoaderCircle, Sparkles, X } from 'lucide-react';
import { analyzeBuilderPage } from '../utils/aiService';
import { validateAiPatches } from '../utils/aiValidation';
import { useAiConfig } from '../context/AiConfigContext';
import AiStatusBanner, { AiStatusBadge } from './AiStatusBanner';
import useBuilderStore from '../store/builderStore';
import './PageReviewPanel.scss';

const SEVERITY_STYLES = {
  high: 'border-rose-200 bg-rose-50 text-rose-700',
  medium: 'border-amber-200 bg-amber-50 text-amber-700',
  low: 'border-slate-200 bg-slate-50 text-slate-600',
};

const CATEGORY_LABELS = {
  design: 'Design',
  consistency: 'Consistency',
  responsive: 'Responsive',
  content: 'Content',
  accessibility: 'Accessibility',
};

export default function PageReviewPanel({ open, onClose, page }) {
  const { getFeatureStatus } = useAiConfig();
  const reviewStatus = getFeatureStatus('pageReview');
  const isAiAvailable = reviewStatus.status === 'enabled' || reviewStatus.status === 'loading';
  const [findings, setFindings] = useState(null);
  const [error, setError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [selectedFindings, setSelectedFindings] = useState(new Set());
  const [appliedFindings, setAppliedFindings] = useState(new Set());
  const [showApplyConfirmation, setShowApplyConfirmation] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applyMessage, setApplyMessage] = useState('');
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef(null);

  const selectedChanges = (findings || [])
    .filter((finding, index) => selectedFindings.has(index) && !appliedFindings.has(index))
    .map((finding) => finding.change)
    .filter(Boolean);

  const beginClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(onClose, 220);
  }, [isClosing, onClose]);

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!open || isClosing) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || isAnalyzing || isClosing) return;
      if (showApplyConfirmation) {
        setShowApplyConfirmation(false);
        setApplyError('');
        return;
      }
      beginClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isAnalyzing, isClosing, showApplyConfirmation, beginClose]);

  if (!open) return null;

  const runReview = async () => {
    setIsAnalyzing(true);
    setError('');
    setFindings(null);
    setSelectedFindings(new Set());
    setAppliedFindings(new Set());
    setApplyError('');
    setApplyMessage('');
    setShowApplyConfirmation(false);
    try {
      const result = await analyzeBuilderPage(page);
      setFindings(result);
    } catch (reviewError) {
      setError(reviewError.message || 'Could not review this page. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const toggleFinding = (index) => {
    setSelectedFindings((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    setApplyError('');
  };

  const applySelectedChanges = () => {
    try {
      const patchValidation = validateAiPatches(selectedChanges);
      if (!patchValidation.valid) {
        setApplyError(`Validation failed before applying changes: ${patchValidation.errors.join(' ')}`);
        return;
      }
      const count = useBuilderStore.getState().applyElementPatches(selectedChanges);
      setAppliedFindings((current) => new Set([...current, ...selectedFindings]));
      setSelectedFindings(new Set());
      setShowApplyConfirmation(false);
      setApplyError('');
      setApplyMessage(`${count} approved change${count === 1 ? '' : 's'} applied. Use Undo in the toolbar to reverse them.`);
    } catch (applyFailure) {
      setApplyError(applyFailure.message || 'Could not apply these changes. Run the review again.');
    }
  };

  return (
    <div className={`pointer-events-none fixed bottom-3 right-3 z-[70] sm:bottom-6 sm:right-6 ${
      isClosing ? 'pointer-events-none' : ''
    }`}>
      <section
        role="dialog"
        aria-labelledby="page-review-title"
        className={`page-review-shell pointer-events-auto relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20 ${
          isClosing ? 'page-review-shell-closing' : ''
        }`}
      >
        <header className="flex shrink-0 items-start justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Sparkles size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="page-review-title" className="font-semibold text-slate-900">AI page review</h2>
                <AiStatusBadge status={reviewStatus.status} compact />
              </div>
              <p className="mt-1 text-sm text-slate-500">{page.pageName || 'Current page'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={beginClose}
            disabled={isAnalyzing || isClosing}
            aria-label="Close page review"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {!isAiAvailable && (
            <AiStatusBanner
              status={reviewStatus.status}
              message={`${reviewStatus.reason} You can still preview breakpoints and edit properties manually.`}
              alternativeLabel="Close & Review Manually"
              onAlternativeClick={beginClose}
              className="mb-4"
            />
          )}
          {!findings && !isAnalyzing && !error && (
            <div className="rounded-xl border border-violet-100 bg-violet-50/70 p-4">
              <h3 className="text-sm font-semibold text-slate-900">Review this page for improvements</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Get suggestions for visual design, consistency, responsive layout, content, and accessibility.
                Your page will not be changed.
              </p>
              <button
                type="button"
                onClick={runReview}
                disabled={!isAiAvailable}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <Sparkles size={15} />
                {isAiAvailable ? 'Analyze page' : 'AI Review Unavailable'}
              </button>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                To create the review, this page's structure, visible text, and theme settings are sent to Gemini.
              </p>
            </div>
          )}

          {isAnalyzing && (
            <div role="status" className="flex flex-col items-center py-16 text-center">
              <LoaderCircle size={28} className="animate-spin text-violet-600" />
              <p className="mt-4 font-medium text-slate-800">Reviewing {page.pageName || 'your page'}…</p>
              <p className="mt-1 text-sm text-slate-500">Checking the page structure and design choices.</p>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <div className="flex items-start gap-2 text-sm text-rose-800">
                <AlertCircle size={17} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
              <button
                type="button"
                onClick={runReview}
                className="mt-3 rounded-lg border border-rose-300 bg-white px-3 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100"
              >
                Try again
              </button>
            </div>
          )}

          {findings && (
            <div aria-live="polite">
              <div className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 size={17} />
                <span>Review complete. Select suggested edits to preview and confirm before applying.</span>
              </div>
              {findings.length === 0 ? (
                <div className="rounded-xl border border-slate-200 p-5 text-center">
                  <h3 className="font-semibold text-slate-900">No clear improvements found</h3>
                  <p className="mt-1 text-sm text-slate-500">Try another review after making changes to this page.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {findings.map((finding, index) => (
                    <article key={`${finding.title}-${index}`} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${SEVERITY_STYLES[finding.severity]}`}>
                          {finding.severity}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {CATEGORY_LABELS[finding.category] || finding.category}
                        </span>
                        {appliedFindings.has(index) && (
                          <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <Check size={13} />
                            Applied
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2 font-semibold text-slate-900">{finding.title}</h3>
                      <p className="mt-2 text-sm leading-5 text-slate-600">{finding.observation}</p>
                      <div className="mt-3 rounded-lg bg-slate-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Suggested improvement</p>
                        <p className="mt-1 text-sm leading-5 text-slate-700">{finding.recommendation}</p>
                      </div>
                      {finding.change && (
                        <div className="mt-3 rounded-lg border border-violet-100 p-3">
                          <label className="flex cursor-pointer items-start gap-2 text-sm font-medium text-slate-800">
                            <input
                              type="checkbox"
                              checked={selectedFindings.has(index)}
                              disabled={appliedFindings.has(index)}
                              onChange={() => toggleFinding(index)}
                              className="mt-0.5 accent-violet-700"
                            />
                            <span>
                              Apply to {finding.change.elementType}: <span className="font-semibold">{finding.change.elementLabel}</span>
                            </span>
                          </label>
                          <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-xs">
                            <div className="min-w-0 rounded-md bg-rose-50 p-2">
                              <p className="font-semibold uppercase tracking-wide text-rose-700">Current</p>
                              <p className="mt-1 break-words text-slate-700">{finding.change.before}</p>
                            </div>
                            <span aria-hidden="true" className="pt-6 text-slate-400">→</span>
                            <div className="min-w-0 rounded-md bg-emerald-50 p-2">
                              <p className="font-semibold uppercase tracking-wide text-emerald-700">Suggested</p>
                              <p className="mt-1 break-words text-slate-700">{finding.change.after}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
              {applyMessage && (
                <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                  {applyMessage}
                </p>
              )}
              {applyError && (
                <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
                  {applyError}
                </p>
              )}
              <button
                type="button"
                onClick={runReview}
                className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Run review again
              </button>
            </div>
          )}
        </div>
        {selectedChanges.length > 0 && (
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3">
            <p className="text-sm text-slate-600">
              {selectedChanges.length} change{selectedChanges.length === 1 ? '' : 's'} selected
            </p>
            <button
              type="button"
              onClick={() => setShowApplyConfirmation(true)}
              className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
            >
              Review and apply
            </button>
          </footer>
        )}
        {showApplyConfirmation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-5">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="apply-changes-title"
              className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            >
              <h3 id="apply-changes-title" className="text-lg font-semibold text-slate-900">
                Apply selected changes?
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                These edits will update the page in the builder. Save the page to persist them.
              </p>
              <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
                {selectedChanges.map((change) => (
                  <div key={`${change.elementId}-${change.field}`} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <p className="font-medium text-slate-800">
                      {change.elementType}: {change.elementLabel} <span className="text-slate-500">({change.field})</span>
                    </p>
                    <p className="mt-1 break-words text-slate-600">
                      <span className="text-rose-700">{change.before}</span>
                      <span className="mx-2 text-slate-400">→</span>
                      <span className="text-emerald-700">{change.after}</span>
                    </p>
                  </div>
                ))}
              </div>
              {applyError && (
                <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {applyError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowApplyConfirmation(false);
                    setApplyError('');
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applySelectedChanges}
                  className="rounded-lg bg-violet-700 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-800"
                >
                  Confirm and apply
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
