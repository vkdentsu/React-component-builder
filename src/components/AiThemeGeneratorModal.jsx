import { useEffect, useState } from 'react';
import {
  Check,
  Columns,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import useBuilderStore from '../store/builderStore';
import { generateAiThemes } from '../utils/aiService';
import { validateAiTheme } from '../utils/aiValidation';
import { useAiConfig } from '../context/AiConfigContext';
import AiStatusBanner, { AiStatusBadge } from './AiStatusBanner';
import { authenticatedFetch } from '../utils/api';
import { loadGoogleFont } from '../utils/loadGoogleFont';
import { normalizeThemeConfig } from '../utils/themeDefaults';
import ThemePreview from './ThemePreview';

const STYLE_OPTIONS = [
  { id: 'auto', label: 'Auto (Best Fit)', desc: 'AI chooses the best style for your purpose' },
  { id: 'modern', label: 'Modern', desc: 'Clean geometry, crisp contrast & balanced spacing' },
  { id: 'minimal', label: 'Minimal', desc: 'Restrained palette, generous whitespace' },
  { id: 'corporate', label: 'Corporate', desc: 'Trustworthy, structured & professional' },
  { id: 'luxury', label: 'Luxury', desc: 'Refined serifs, rich tones & editorial poise' },
  { id: 'colorful', label: 'Colorful', desc: 'Expressive, vibrant & energetic accents' },
];

const PURPOSE_PRESETS = [
  'SaaS / Web App',
  'E-commerce Store',
  'Portfolio / Creative Agency',
  'Fintech / Banking',
  'Healthcare / Wellness',
  'Editorial / Blog',
  'Restaurant / Hospitality',
  'Education / Course',
];

const PROMPT_EXAMPLES = [
  'A high-trust fintech dashboard with deep navy, electric cyan accents, and crisp sans-serif typography',
  'An artisanal coffee roastery with warm cream surfaces, espresso browns, and editorial serif headings',
  'A futuristic AI developer platform in dark mode with neon violet gradients and sharp borders',
  'A serene wellness & spa booking site with sage green, soft stone neutrals, and rounded pill buttons',
];

function VariationMiniPreview({ variation, selected, onSelect }) {
  const tokens = normalizeThemeConfig(variation.configJson);
  const { colors, typography, borderRadius, shadows, components } = tokens;
  const headingFont = typography.fonts?.heading || typography.fontFamily || 'Inter';
  const bodyFont = typography.fonts?.body || typography.fontFamily || 'Inter';
  const btnComp = components.button || {};
  const cardComp = components.card || {};
  const inputComp = components.input || {};
  const cardShadow = shadows[cardComp.shadow] || shadows.sm || 'none';
  const btnShadow = shadows[btnComp.shadow] || 'none';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group flex flex-col rounded-2xl border-2 bg-white text-left transition-all cursor-pointer overflow-hidden ${
        selected
          ? 'border-blue-600 ring-4 ring-blue-500/15 shadow-lg'
          : 'border-slate-200 hover:border-slate-300 shadow-xs hover:shadow-md'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="truncate text-sm font-bold text-slate-900">{variation.name}</h4>
            <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
              {variation.style}
            </span>
          </div>
          {variation.description && (
            <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{variation.description}</p>
          )}
        </div>
        <div
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
            selected
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-300 bg-white text-transparent group-hover:border-blue-400'
          }`}
        >
          <Check size={13} />
        </div>
      </div>

      {/* Live Theme Canvas Preview */}
      <div
        className="flex-1 space-y-3 p-4"
        style={{
          backgroundColor: colors.background,
          color: colors.text,
          fontFamily: `'${bodyFont}', sans-serif`,
        }}
      >
        {/* Typography & Accent Badge */}
        <div className="flex items-center justify-between gap-2">
          <span
            className="px-2 py-0.5 text-[10px] font-semibold text-white"
            style={{
              backgroundColor: colors.accent || colors.secondary,
              borderRadius: borderRadius.full,
            }}
          >
            {headingFont} / {bodyFont}
          </span>
          <div className="flex items-center -space-x-1">
            {[colors.primary, colors.secondary, colors.accent, colors.surface, colors.text].map((hex, i) => (
              <span
                key={`${hex}-${i}`}
                title={hex}
                className="h-4 w-4 rounded-full border border-white/80 shadow-xs"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        {/* Heading + Copy */}
        <div>
          <h5
            className="truncate text-base font-bold"
            style={{
              fontFamily: `'${headingFont}', sans-serif`,
              fontWeight: typography.fontWeights?.heading || 700,
              color: colors.text,
            }}
          >
            Design with clarity
          </h5>
          <p className="mt-0.5 line-clamp-2 text-xs" style={{ color: colors.textMuted }}>
            Consistent colors, spacing, and components across every page.
          </p>
        </div>

        {/* Card + Input + Buttons */}
        <div
          className="space-y-2.5 border p-3"
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: cardComp.borderWidth || '1px',
            borderRadius: cardComp.borderRadius || borderRadius.md,
            boxShadow: cardShadow,
          }}
        >
          <input
            readOnly
            value="Email address"
            aria-label="Preview input"
            className="w-full border px-2.5 py-1.5 text-[11px]"
            style={{
              backgroundColor: colors.background,
              borderColor: colors.border,
              borderWidth: inputComp.borderWidth || '1px',
              borderRadius: inputComp.borderRadius || borderRadius.sm,
              color: colors.textMuted,
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-block px-3 py-1.5 text-[11px] font-semibold text-white transition-transform"
              style={{
                backgroundColor: colors.primary,
                borderRadius: btnComp.borderRadius || borderRadius.md,
                boxShadow: btnShadow,
              }}
            >
              Get Started
            </span>
            <span
              className="inline-block border px-3 py-1.5 text-[11px] font-medium"
              style={{
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.text,
                borderRadius: btnComp.borderRadius || borderRadius.md,
              }}
            >
              Learn More
            </span>
          </div>
        </div>
      </div>

      {/* Token Footer */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[10px] text-slate-500">
        <span>Radius: {btnComp.borderRadius || borderRadius.md}</span>
        <span>Hover: {btnComp.hoverEffect || 'scale'}</span>
        <span>Max: {tokens.layout?.contentWidth || '1140px'}</span>
      </div>
    </div>
  );
}

export default function AiThemeGeneratorModal({
  isOpen,
  onClose,
  onThemeSaved,
  onCustomizeTheme,
}) {
  const { createTheme, availableThemes, selectTheme } = useBuilderStore();
  const { getFeatureStatus } = useAiConfig();
  const themeStatus = getFeatureStatus('themeGeneration');
  const isAiAvailable = themeStatus.status === 'enabled' || themeStatus.status === 'loading';

  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('auto');
  const [purpose, setPurpose] = useState('');
  const [variationsCount, setVariationsCount] = useState(3);
  const [referenceFile, setReferenceFile] = useState(null);
  const [referencePreviewUrl, setReferencePreviewUrl] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [referenceAnalysis, setReferenceAnalysis] = useState(null);
  const [variations, setVariations] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [viewMode, setViewMode] = useState('compare'); // 'compare' | 'preview'

  const [projects, setProjects] = useState([]);
  const [applyProjectId, setApplyProjectId] = useState('');
  const [applyToBuilder, setApplyToBuilder] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    authenticatedFetch('/api/projects')
      .then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        setProjects(Array.isArray(json?.data) ? json.data : []);
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
    };
  }, [referencePreviewUrl]);

  useEffect(() => {
    variations.forEach((v) => {
      const typo = v?.configJson?.typography;
      if (!typo) return;
      [typo.fontFamily, typo.fonts?.primary, typo.fonts?.heading, typo.fonts?.body, typo.fonts?.button]
        .filter(Boolean)
        .forEach((font) => loadGoogleFont(font));
    });
  }, [variations]);

  if (!isOpen) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPEG, or WebP reference image.');
      return;
    }
    if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
    setReferenceFile(file);
    setReferencePreviewUrl(URL.createObjectURL(file));
    setError('');
  };

  const clearReferenceImage = () => {
    if (referencePreviewUrl) URL.revokeObjectURL(referencePreviewUrl);
    setReferenceFile(null);
    setReferencePreviewUrl('');
  };

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (!prompt.trim() && !referenceFile && !purpose.trim()) {
      setError('Enter a prompt, select a website purpose, or upload a reference image.');
      return;
    }

    setGenerating(true);
    setError('');
    setSuccessMessage('');
    try {
      const result = await generateAiThemes({
        prompt: prompt.trim(),
        style,
        purpose: purpose.trim(),
        variationsCount,
        referenceFile,
      });
      setVariations(result.variations || []);
      setReferenceAnalysis(result.referenceAnalysis || null);
      setSelectedIndex(0);
    } catch (err) {
      setError(err.message || 'Could not generate themes.');
    } finally {
      setGenerating(false);
    }
  };

  const selectedVariation = variations[selectedIndex] || null;

  const uniqueThemeName = (baseName) => {
    const used = new Set(availableThemes.map((t) => t.name?.trim().toLowerCase()));
    const clean = (baseName || 'AI Generated Theme').trim();
    if (!used.has(clean.toLowerCase())) return clean;
    let suffix = 2;
    while (used.has(`${clean} ${suffix}`.toLowerCase())) suffix += 1;
    return `${clean} ${suffix}`;
  };

  const handleSaveAndApply = async () => {
    if (!selectedVariation) return;

    const validation = validateAiTheme(selectedVariation);
    if (!validation.valid) {
      setError(`Theme failed validation before saving: ${validation.errors.join(' ')}`);
      return;
    }

    if (applyProjectId) {
      const targetProject = projects.find((p) => p.id === applyProjectId);
      const confirmed = window.confirm(
        `Applying "${selectedVariation.name}" will update all existing pages in project "${targetProject?.name || 'selected project'}". Continue?`,
      );
      if (!confirmed) return;
    }

    setSaving(true);
    setError('');
    setSuccessMessage('');
    try {
      const savedTheme = await createTheme({
        name: uniqueThemeName(selectedVariation.name),
        configJson: normalizeThemeConfig(selectedVariation.configJson),
      });

      if (applyToBuilder) {
        selectTheme(savedTheme.id);
      }

      let projectNote = '';
      if (applyProjectId) {
        const res = await authenticatedFetch(`/api/projects/${encodeURIComponent(applyProjectId)}/apply-theme`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ themeId: savedTheme.id }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || 'Theme saved, but failed to apply to project pages.');
        }
        const count = json.data?.updatedPagesCount ?? 0;
        projectNote = ` and applied to ${count} project page${count === 1 ? '' : 's'}`;
      }

      setSuccessMessage(`Saved "${savedTheme.name}" to your theme library${projectNote}.`);
      await onThemeSaved?.(savedTheme);
    } catch (err) {
      setError(err.message || 'Failed to save theme.');
    } finally {
      setSaving(false);
    }
  };

  const handleCustomize = async () => {
    if (!selectedVariation) return;
    setSaving(true);
    setError('');
    try {
      const savedTheme = await createTheme({
        name: uniqueThemeName(selectedVariation.name),
        configJson: normalizeThemeConfig(selectedVariation.configJson),
      });
      await onThemeSaved?.(savedTheme);
      onClose();
      onCustomizeTheme?.(savedTheme.id);
    } catch (err) {
      setError(err.message || 'Could not open theme in editor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI Theme Generator"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/25 text-indigo-300 ring-1 ring-indigo-400/30">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold tracking-tight">AI Theme Generator</h2>
                <AiStatusBadge status={themeStatus.status} compact />
              </div>
              <p className="text-[11px] text-slate-300">
                Generate complete design systems from prompts, website purpose, or reference screenshots.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Theme Generator"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left Controls */}
          <form
            onSubmit={handleGenerate}
            className="flex min-h-0 flex-col justify-between overflow-y-auto border-b border-slate-200 bg-slate-50/60 p-5 lg:border-b-0 lg:border-r"
          >
            <div className="space-y-4">
              {/* Prompt */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Describe your theme
                </label>
                <textarea
                  rows={3}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., Modern SaaS analytics platform with deep slate surfaces, emerald accents, and clean geometric typography..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {PROMPT_EXAMPLES.map((ex, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPrompt(ex)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-600 hover:border-blue-300 hover:text-blue-700"
                    >
                      Example {i + 1}
                    </button>
                  ))}
                </div>
              </div>

              {/* Design Style */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Design Style
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStyle(opt.id)}
                      title={opt.desc}
                      className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        style === opt.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Website Purpose */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Website Purpose / Industry
                </label>
                <input
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g., Fintech, E-commerce, Portfolio..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {PURPOSE_PRESETS.slice(0, 6).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPurpose(item)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium border transition-colors ${
                        purpose === item
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reference Image Upload */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-800">
                  Reference Image / Screenshot (Optional)
                </label>
                {referencePreviewUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                    <img
                      src={referencePreviewUrl}
                      alt="Reference design"
                      className="h-28 w-full rounded-lg object-cover"
                    />
                    <button
                      type="button"
                      onClick={clearReferenceImage}
                      aria-label="Remove reference image"
                      className="absolute right-3 top-3 rounded-lg bg-slate-900/75 p-1.5 text-white hover:bg-rose-600"
                    >
                      <Trash2 size={13} />
                    </button>
                    <p className="mt-1.5 truncate text-[10px] text-slate-500">{referenceFile?.name}</p>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-center hover:border-blue-400 hover:bg-blue-50/30">
                    <Upload size={16} className="text-slate-400" />
                    <span className="text-xs font-medium text-slate-700">Upload design screenshot</span>
                    <span className="text-[10px] text-slate-400">PNG, JPEG, or WebP</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {/* Variations Count */}
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span>Variations to Generate</span>
                  <span className="font-mono text-blue-600">{variationsCount}</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[2, 3, 4].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setVariationsCount(count)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold ${
                        variationsCount === count
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {count} Themes
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={generating || !isAiAvailable}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generating ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
              {generating ? 'Generating Themes...' : !isAiAvailable ? 'AI Unavailable' : 'Generate Theme Variations'}
            </button>
          </form>

          {/* Right Results & Comparison */}
          <div className="flex min-h-0 flex-col overflow-hidden bg-white">
            {/* Toolbar */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <div className="flex items-center gap-2">
                <Palette size={15} className="text-blue-600" />
                <span className="text-xs font-semibold text-slate-800">
                  {variations.length > 0
                    ? `${variations.length} Generated Variations`
                    : 'Generated Theme Variations'}
                </span>
              </div>

              {variations.length > 0 && (
                <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('compare')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      viewMode === 'compare' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Columns size={12} /> Compare
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      viewMode === 'preview' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    <Eye size={12} /> Full Preview
                  </button>
                </div>
              )}
            </div>

            {/* Content Area */}
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {!isAiAvailable && (
                <AiStatusBanner
                  status={themeStatus.status}
                  message={`${themeStatus.reason} You can switch to manual theme creation or use built-in preset themes.`}
                  alternativeLabel="Close & Create Manually"
                  onAlternativeClick={onClose}
                  className="mb-4"
                />
              )}
              {error && (
                <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {successMessage && (
                <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  <Check size={14} className="text-emerald-600 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {referenceAnalysis && (
                <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs">
                  <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-indigo-900">
                    <ImageIcon size={14} className="text-indigo-600" />
                    <span>Reference Image Analysis</span>
                  </div>
                  <div className="grid gap-1.5 text-[11px] text-indigo-950/80 sm:grid-cols-2">
                    {referenceAnalysis.visualStyle && <p><strong>Style:</strong> {referenceAnalysis.visualStyle}</p>}
                    {referenceAnalysis.mood && <p><strong>Mood:</strong> {referenceAnalysis.mood}</p>}
                    {referenceAnalysis.paletteSummary && <p><strong>Palette:</strong> {referenceAnalysis.paletteSummary}</p>}
                    {referenceAnalysis.typographyStyle && <p><strong>Typography:</strong> {referenceAnalysis.typographyStyle}</p>}
                  </div>
                </div>
              )}

              {generating ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-3 text-center">
                  <Loader2 size={28} className="animate-spin text-blue-600" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Crafting {variationsCount} complete themes...</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Generating palettes, typography scales, spacing, shadows, and component styles.
                    </p>
                  </div>
                </div>
              ) : variations.length === 0 ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                    <Layers size={22} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-800">Ready to generate your theme</h3>
                  <p className="mt-1 max-w-md text-xs text-slate-500">
                    Enter a natural-language prompt, pick a style and website purpose, or upload a design screenshot to generate multiple complete theme variations.
                  </p>
                </div>
              ) : viewMode === 'compare' ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {variations.map((variation, idx) => (
                    <VariationMiniPreview
                      key={`${variation.name}-${idx}`}
                      variation={variation}
                      selected={idx === selectedIndex}
                      onSelect={() => setSelectedIndex(idx)}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-wrap gap-2">
                    {variations.map((v, idx) => (
                      <button
                        key={`${v.name}-${idx}`}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                          idx === selectedIndex
                            ? 'border-blue-600 bg-blue-50 text-blue-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {v.name}
                      </button>
                    ))}
                  </div>
                  {selectedVariation && (
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <ThemePreview tokens={normalizeThemeConfig(selectedVariation.configJson)} fullWidth />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer Actions */}
            {selectedVariation && (
              <footer className="flex shrink-0 flex-col gap-3 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={applyToBuilder}
                      onChange={(e) => setApplyToBuilder(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Set as active theme</span>
                  </label>

                  {projects.length > 0 && (
                    <select
                      aria-label="Apply to project pages"
                      value={applyProjectId}
                      onChange={(e) => setApplyProjectId(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">Save to library only</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          Apply to all pages in "{p.name}"
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCustomize}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Sliders size={14} /> Customize Properties
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAndApply}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {applyProjectId ? 'Save & Apply Globally' : 'Save to Theme Library'}
                  </button>
                </div>
              </footer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
