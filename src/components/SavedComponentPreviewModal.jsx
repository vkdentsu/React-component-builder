import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import PreviewModal from './PreviewModal';
import { authenticatedFetch } from '../utils/api';

export default function SavedComponentPreviewModal({ componentId, onClose }) {
  const [component, setComponent] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const fetchComponent = async () => {
      try {
        const response = await authenticatedFetch(`/api/components/${componentId}`);
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error?.message || 'Could not load this component.');
        }
        if (!Array.isArray(result.data?.contentJson?.rows)) {
          throw new Error('This component has no saved builder content to preview.');
        }
        if (!cancelled) setComponent(result.data);
      } catch (previewError) {
        if (!cancelled) setError(previewError.message || 'Could not load this component.');
      }
    };

    fetchComponent();
    return () => {
      cancelled = true;
    };
  }, [componentId]);

  if (component) {
    return (
      <PreviewModal
        open
        onClose={onClose}
        rowsOverride={component.contentJson.rows}
        nameOverride={component.name}
        globalFontOverride={component.contentJson.globalFont}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/95 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-gray-700 bg-gray-800 p-5 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Preview component</h2>
            <p className="mt-2 text-xs text-gray-300" role={error ? 'alert' : undefined}>
              {error || 'Loading component preview...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close component preview"
            className="rounded p-1 text-gray-400 hover:bg-gray-700 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
