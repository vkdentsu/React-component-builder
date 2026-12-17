import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Plus, Sliders, Copy, Check, Sparkles } from 'lucide-react';
import useBuilderStore from '../store/builderStore';
import AiThemeGeneratorModal from './AiThemeGeneratorModal';
import useAiMode from '../context/useAiMode';

export default function ThemeSelector() {
  const { aiEnabled } = useAiMode();
  const {
    activeTheme,
    availableThemes,
    selectTheme,
    openThemeModal,
    cloneTheme,
  } = useBuilderStore();

  const [open, setOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const colors = activeTheme?.configJson?.colors || {};

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Active Theme & Style Settings"
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors duration-150 max-w-[170px]"
      >
        <div className="flex items-center -space-x-1 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-white shadow-xs"
            style={{ backgroundColor: colors.primary || '#3b82f6' }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border border-white shadow-xs"
            style={{ backgroundColor: colors.secondary || '#8b5cf6' }}
          />
        </div>
        <span className="truncate">{activeTheme?.name || 'Theme'}</span>
        <ChevronDown
          size={13}
          className={`text-gray-400 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-1.5 w-72 bg-white rounded-xl border border-gray-200 shadow-xl z-50 overflow-hidden animate-[fadeIn_0.12s_ease]">
          {/* Header */}
          <div className="px-3 py-2 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
            <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">
              Theme Styles
            </span>
            <button
              onClick={() => {
                setOpen(false);
                openThemeModal('palette');
              }}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              <Plus size={13} /> New Theme
            </button>
          </div>

          {/* Theme list */}
          <div className="max-h-64 overflow-y-auto py-1 divide-y divide-gray-50">
            {availableThemes.map((theme) => {
              const isActive = theme.id === activeTheme?.id;
              const themeColors = theme.configJson?.colors || {};

              return (
                <div
                  key={theme.id}
                  onClick={() => {
                    selectTheme(theme.id);
                    setOpen(false);
                  }}
                  className={`group flex items-center justify-between px-3 py-2 text-xs cursor-pointer transition-colors duration-100
                    ${isActive ? 'bg-blue-50/70 text-blue-900 font-medium' : 'hover:bg-gray-50 text-gray-700'}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {/* Color swatches */}
                    <div className="flex items-center -space-x-1 shrink-0">
                      <span
                        className="w-3 h-3 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: themeColors.primary || '#3b82f6' }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: themeColors.secondary || '#8b5cf6' }}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: themeColors.surface || '#f8fafc' }}
                      />
                    </div>

                    <div className="truncate">
                      <span className="block truncate">{theme.name}</span>
                      <span className="block text-[10px] text-gray-400 font-normal">
                        {theme.configJson?.typography?.fontFamily || 'Inter'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {isActive && <Check size={14} className="text-blue-600 mr-1" />}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        cloneTheme(theme.id);
                      }}
                      title="Duplicate theme"
                      className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-200/60 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Copy size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer - Open Configurator */}
          <div className="p-2 border-t border-gray-100 bg-gray-50/80 space-y-1.5">
            {aiEnabled && (
              <button
                onClick={() => {
                  setOpen(false);
                  setAiModalOpen(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 shadow-2xs transition-colors"
              >
                <Sparkles size={13} />
                Generate Theme with AI
              </button>
            )}
            <button
              onClick={() => {
                setOpen(false);
                openThemeModal('palette');
              }}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 shadow-2xs transition-colors"
            >
              <Sliders size={13} className="text-blue-600" />
              Edit Theme Styles
            </button>
          </div>
        </div>
      )}

      {aiEnabled && (
        <AiThemeGeneratorModal
          isOpen={aiModalOpen}
          onClose={() => setAiModalOpen(false)}
          onFallback={(error) => {
            setAiModalOpen(false);
            openThemeModal('palette');
            setFallbackNotice(`AI theme generation is unavailable. Switched to the manual theme editor. ${error.message}`);
          }}
          onCustomizeTheme={(themeId) => {
            selectTheme(themeId);
            openThemeModal('palette');
          }}
        />
      )}
      {fallbackNotice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[90] max-w-sm rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <p>{fallbackNotice}</p>
            <button
              type="button"
              onClick={() => setFallbackNotice('')}
              aria-label="Dismiss AI fallback message"
              className="font-semibold"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
