import { useEffect, useState } from 'react';
import { AlertCircle, Clock3, Eye, History, LoaderCircle, RotateCcw, X } from 'lucide-react';
import { authenticatedFetch } from '../utils/api';
import GeneratedJsxPreview from './GeneratedJsxPreview';
import PreviewModal from './PreviewModal';

const sourceLabels = {
  PROMPT: 'Prompt generated',
  AI_ASSISTANT: 'AI assistant',
  BUILDER: 'Build editor',
  RESTORE: 'Restored revision',
  LEGACY: 'Before history',
};

function getSnapshotRows(contentJson) {
  if (Array.isArray(contentJson?.rows)) return contentJson.rows;
  if (Array.isArray(contentJson)) return contentJson;
  return null;
}

export default function PageVersionHistoryModal({
  open,
  pageId,
  pageName,
  currentVersion,
  theme,
  onClose,
  onRestored,
}) {
  const [versions, setVersions] = useState([]);
  const [loadedPageId, setLoadedPageId] = useState(null);
  const [isRestoring, setIsRestoring] = useState(null);
  const [error, setError] = useState('');
  const [previewVersion, setPreviewVersion] = useState(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!open || !pageId) return undefined;
    let cancelled = false;
    authenticatedFetch(`/api/pages/${encodeURIComponent(pageId)}/versions`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Could not load page history.');
        if (!cancelled) {
          setVersions(result.data || []);
          setLoadedPageId(pageId);
          setError('');
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setVersions([]);
          setLoadedPageId(pageId);
          setError(loadError.message || 'Could not load page history.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, pageId, loadAttempt]);

  const closeHistory = () => {
    setPreviewVersion(null);
    onClose();
  };

  const retryLoading = () => {
    setLoadedPageId(null);
    setError('');
    setLoadAttempt((attempt) => attempt + 1);
  };

  const restoreVersion = async (version) => {
    if (isRestoring !== null || !window.confirm(`Restore version ${version.version}? This will create a new history entry.`)) return;
    setIsRestoring(version.version);
    setError('');
    try {
      const response = await authenticatedFetch(
        `/api/pages/${encodeURIComponent(pageId)}/versions/${version.version}/restore`,
        { method: 'POST' },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Could not restore this revision.');
      await onRestored(result.data);
      closeHistory();
    } catch (restoreError) {
      setError(restoreError.message || 'Could not restore this revision.');
    } finally {
      setIsRestoring(null);
    }
  };

  if (!open) return null;

  const previewRows = getSnapshotRows(previewVersion?.contentJson);

  return (
    <>
      <div className={`fixed inset-0 ${previewVersion ? 'z-40' : 'z-[60]'} flex items-center justify-center bg-slate-950/50 p-4`}>
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="page-version-history-title"
          className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                <History size={18} />
              </span>
              <div>
                <h2 id="page-version-history-title" className="font-semibold text-slate-900">Version history</h2>
                <p className="text-sm text-slate-500">{pageName || 'Page'}</p>
              </div>
            </div>
            <button type="button" onClick={closeHistory} aria-label="Close version history" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
              <X size={18} />
            </button>
          </header>

          {error && (
            <p role="alert" className="mx-5 mt-4 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {loadedPageId !== pageId ? (
              <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                <LoaderCircle size={17} className="animate-spin" />
                Loading saved revisions...
              </div>
            ) : error && versions.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-10 text-center">
                <p className="text-sm text-slate-600">Version history could not be loaded.</p>
                <button
                  type="button"
                  onClick={retryLoading}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Retry
                </button>
              </div>
            ) : versions.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No saved revisions yet.</p>
            ) : (
              <ol className="space-y-3">
                {versions.map((version) => {
                  const rows = getSnapshotRows(version.contentJson);
                  const hasGeneratedJsx = version.contentJson?.type === 'generated-jsx'
                    && typeof version.contentJson.jsx === 'string';
                  return (
                    <li key={version.id} className="rounded-xl border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-slate-900">Version {version.version}</h3>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                              {sourceLabels[version.source] || version.source}
                            </span>
                            {version.version === currentVersion && (
                              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">Current</span>
                            )}
                          </div>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                            <Clock3 size={13} />
                            {new Date(version.createdAt).toLocaleString()}
                          </p>
                          {version.prompt && (
                            <details className="mt-2 text-sm text-slate-600">
                              <summary className="cursor-pointer font-medium">View prompt</summary>
                              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-slate-50 p-3">{version.prompt}</p>
                            </details>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewVersion(version)}
                            disabled={!rows && !hasGeneratedJsx}
                            title={rows || hasGeneratedJsx ? 'Preview this saved revision' : 'Preview is unavailable for this content type'}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Eye size={14} />
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => restoreVersion(version)}
                            disabled={version.version === currentVersion || isRestoring !== null}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            {isRestoring === version.version
                              ? <LoaderCircle size={14} className="animate-spin" />
                              : <RotateCcw size={14} />}
                            Restore
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </section>
      </div>
      {previewVersion?.contentJson?.type === 'generated-jsx' ? (
        <div className="fixed inset-0 z-[70] flex flex-col bg-gray-900/95">
          <header className="flex shrink-0 items-center justify-between border-b border-gray-700 px-5 py-3">
            <h2 className="text-sm font-semibold text-white">
              Preview - {pageName || 'Page'} - Version {previewVersion.version}
            </h2>
            <button
              type="button"
              onClick={() => setPreviewVersion(null)}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-gray-300 hover:bg-gray-800 hover:text-white"
            >
              <X size={14} />
              Close preview
            </button>
          </header>
          <div className="flex-1 overflow-auto bg-white p-4">
            <GeneratedJsxPreview
              componentName={pageName || 'Page'}
              jsx={previewVersion.contentJson.jsx}
            />
          </div>
        </div>
      ) : previewVersion && (
        <PreviewModal
          open={Boolean(previewVersion)}
          onClose={() => setPreviewVersion(null)}
          rowsOverride={previewRows || []}
          nameOverride={`${pageName || 'Page'} - Version ${previewVersion.version}`}
          globalFontOverride={previewVersion.contentJson?.globalFont}
          themeOverride={theme?.configJson}
        />
      )}
    </>
  );
}
