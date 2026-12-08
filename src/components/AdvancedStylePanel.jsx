import { useState } from 'react';
import { Link2, Unlink2, RotateCcw, ChevronDown, Monitor, Tablet, Smartphone } from 'lucide-react';
import useBuilderStore from '../store/builderStore';
import { BOX_SHADOW_OPTIONS } from '../utils/advancedStyle';

const THEME_COLOR_TOKENS = [
  { key: 'primary', label: 'Primary', varName: 'var(--theme-primary)' },
  { key: 'secondary', label: 'Secondary', varName: 'var(--theme-secondary)' },
  { key: 'surface', label: 'Surface', varName: 'var(--theme-surface)' },
  { key: 'background', label: 'Bg', varName: 'var(--theme-bg)' },
  { key: 'text', label: 'Text', varName: 'var(--theme-text)' },
  { key: 'border', label: 'Border', varName: 'var(--theme-border)' },
];

function Accordion({ title, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-gray-100 pb-3 mb-3 last:border-0 last:mb-0 last:pb-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between py-1 text-[10px] font-semibold uppercase tracking-widest text-gray-500 hover:text-gray-800"
      >
        <span>{title}</span>
        <ChevronDown size={13} className={`transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-2.5 flex flex-col gap-2.5">{children}</div>}
    </div>
  );
}

function TokenColorInput({ label, value, onChange }) {
  const activeTheme = useBuilderStore((s) => s.activeTheme);
  const colors = activeTheme?.configJson?.colors || {};
  const matched = THEME_COLOR_TOKENS.find((t) => value === t.varName);

  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-[11px] text-gray-500">{label}</label>}
      <div className="flex flex-wrap gap-1">
        {THEME_COLOR_TOKENS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.varName)}
            title={`${t.label} (${colors[t.key] || ''})`}
            className={`h-4 px-1 rounded flex items-center gap-1 text-[9px] border ${
              matched?.varName === t.varName
                ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold'
                : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}
          >
            <span className="w-2 h-2 rounded-full border border-black/10" style={{ backgroundColor: colors[t.key] || '#000' }} />
            {t.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={matched ? (colors[matched.key] || '#000000') : (/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#000000')}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-6 rounded cursor-pointer border border-gray-200 p-0.5 shrink-0"
        />
        <input
          type="text"
          value={value || ''}
          placeholder="None / #hex / var(...)"
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 min-w-0 border border-gray-200 rounded-md px-2 py-1 text-[11px] font-mono focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Clear"
            className="text-[10px] text-gray-400 hover:text-gray-700 px-1"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

function BoxModelControl({ label, value = {}, onChange, sides = ['top', 'right', 'bottom', 'left'], sideLabels = ['T', 'R', 'B', 'L'], units = ['px', 'rem', '%'] }) {
  const linked = value.linked ?? true;
  const unit = value.unit || units[0];

  const handleSideChange = (side, nextVal) => {
    if (linked) {
      const next = { ...value, unit, linked };
      sides.forEach((s) => { next[s] = nextVal; });
      onChange(next);
    } else {
      onChange({ ...value, unit, linked, [side]: nextVal });
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-gray-500">{label}</span>
        <div className="flex items-center gap-1">
          <select
            value={unit}
            onChange={(e) => onChange({ ...value, unit: e.target.value })}
            className="border border-gray-200 rounded px-1 py-0.5 text-[10px] bg-white text-gray-600"
          >
            {units.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <button
            type="button"
            onClick={() => onChange({ ...value, linked: !linked })}
            title={linked ? 'Unlink sides' : 'Link all sides'}
            className={`p-1 rounded border ${linked ? 'border-blue-400 bg-blue-50 text-blue-600' : 'border-gray-200 text-gray-400 hover:text-gray-600'}`}
          >
            {linked ? <Link2 size={11} /> : <Unlink2 size={11} />}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {sides.map((side, idx) => (
          <div key={side} className="flex flex-col items-center gap-0.5">
            <input
              type="text"
              value={value[side] ?? ''}
              placeholder="0"
              onChange={(e) => handleSideChange(side, e.target.value)}
              className="w-full border border-gray-200 rounded px-1 py-1 text-[11px] text-center font-mono focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white"
            />
            <span className="text-[9px] text-gray-400">{sideLabels[idx]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdvancedStylePanel({ advancedStyle = {}, onChange }) {
  const [boxDevice, setBoxDevice] = useState('desktop');
  const activeTheme = useBuilderStore((s) => s.activeTheme);
  const configStyles = activeTheme?.configJson?.configStyles || [];

  const adv = advancedStyle || {};
  const patch = (next) => onChange({ ...adv, ...next });

  const updateResponsiveBox = (prop, nextBox) => {
    const current = adv[prop] || {};
    patch({
      [prop]: {
        ...current,
        [boxDevice]: nextBox,
      },
    });
  };

  const currentClasses = (adv.cssClasses || '').split(/\s+/).filter(Boolean);
  const toggleThemeClass = (cls) => {
    const exists = currentClasses.includes(cls);
    const next = exists ? currentClasses.filter((c) => c !== cls) : [...currentClasses, cls];
    patch({ cssClasses: next.join(' ') });
  };

  return (
    <div className="flex flex-col">
      <Accordion title="Layout & Spacing" defaultOpen>
        <div className="flex items-center justify-between bg-gray-50 rounded-md p-1 border border-gray-200">
          {[
            { id: 'desktop', Icon: Monitor, label: 'Desktop' },
            { id: 'tablet', Icon: Tablet, label: 'Tablet' },
            { id: 'mobile', Icon: Smartphone, label: 'Mobile' },
          ].map(({ id, Icon, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setBoxDevice(id)}
              title={label}
              className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[10px] font-medium transition-colors ${
                boxDevice === id ? 'bg-white text-blue-600 shadow-xs' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Icon size={11} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <BoxModelControl
          label={`Margin (${boxDevice})`}
          value={adv.margin?.[boxDevice] || {}}
          onChange={(next) => updateResponsiveBox('margin', next)}
        />
        <BoxModelControl
          label={`Padding (${boxDevice})`}
          value={adv.padding?.[boxDevice] || {}}
          onChange={(next) => updateResponsiveBox('padding', next)}
        />
      </Accordion>

      <Accordion title="Background">
        <div className="grid grid-cols-3 gap-1 bg-gray-50 p-1 rounded-md border border-gray-200">
          {[
            { id: 'none', label: 'None' },
            { id: 'classic', label: 'Solid' },
            { id: 'gradient', label: 'Gradient' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patch({ backgroundType: opt.id })}
              className={`py-1 rounded text-[10px] font-medium ${
                (adv.backgroundType || 'none') === opt.id ? 'bg-white text-blue-600 shadow-xs' : 'text-gray-500'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {adv.backgroundType === 'classic' && (
          <TokenColorInput
            label="Background Color"
            value={adv.backgroundColor || ''}
            onChange={(v) => patch({ backgroundColor: v })}
          />
        )}
        {adv.backgroundType === 'gradient' && (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] text-gray-500">Type</label>
                <select
                  value={adv.gradientType || 'linear'}
                  onChange={(e) => patch({ gradientType: e.target.value })}
                  className="border border-gray-200 rounded px-2 py-1 text-[11px] bg-white"
                >
                  <option value="linear">Linear</option>
                  <option value="radial">Radial</option>
                </select>
              </div>
              {(adv.gradientType || 'linear') === 'linear' && (
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] text-gray-500">Angle ({adv.gradientAngle ?? 135}°)</label>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={adv.gradientAngle ?? 135}
                    onChange={(e) => patch({ gradientAngle: Number(e.target.value) })}
                    className="w-full accent-blue-600 mt-1.5"
                  />
                </div>
              )}
            </div>
            <TokenColorInput label="Start Color" value={adv.gradientStart || '#2563eb'} onChange={(v) => patch({ gradientStart: v })} />
            <TokenColorInput label="End Color" value={adv.gradientEnd || '#7c3aed'} onChange={(v) => patch({ gradientEnd: v })} />
          </div>
        )}
      </Accordion>

      <Accordion title="Border & Radius">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-gray-500">Border Style</label>
          <select
            value={adv.borderStyle || 'none'}
            onChange={(e) => patch({ borderStyle: e.target.value })}
            className="w-full border border-gray-200 rounded-md px-2 py-1.5 text-[11px] bg-white"
          >
            {['none', 'solid', 'dashed', 'dotted', 'double'].map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
        {adv.borderStyle && adv.borderStyle !== 'none' && (
          <>
            <BoxModelControl
              label="Border Width"
              value={adv.borderWidth || { top: '1', right: '1', bottom: '1', left: '1', unit: 'px', linked: true }}
              onChange={(v) => patch({ borderWidth: v })}
              units={['px']}
            />
            <TokenColorInput label="Border Color" value={adv.borderColor || ''} onChange={(v) => patch({ borderColor: v })} />
          </>
        )}
        <BoxModelControl
          label="Border Radius"
          value={adv.borderRadius || {}}
          onChange={(v) => patch({ borderRadius: v })}
          sides={['topLeft', 'topRight', 'bottomRight', 'bottomLeft']}
          sideLabels={['TL', 'TR', 'BR', 'BL']}
          units={['px', '%', 'rem']}
        />
      </Accordion>

      <Accordion title="Shadow, Opacity & Hover">
        <div className="flex flex-col gap-1">
          <label className="text-[11px] text-gray-500">Box Shadow</label>
          <select
            value={adv.boxShadowPreset || 'none'}
            onChange={(e) => patch({ boxShadowPreset: e.target.value })}
            className="w-full border border-gray-200 rounded-md px-2 py-1.5 text-[11px] bg-white"
          >
            {BOX_SHADOW_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        {adv.boxShadowPreset === 'custom' && (
          <div className="grid grid-cols-2 gap-1.5 bg-gray-50 p-2 rounded border border-gray-200">
            {[
              ['x', 'X (px)'],
              ['y', 'Y (px)'],
              ['blur', 'Blur'],
              ['spread', 'Spread'],
            ].map(([k, lbl]) => (
              <label key={k} className="text-[10px] text-gray-500">
                {lbl}
                <input
                  type="number"
                  value={adv.boxShadowCustom?.[k] ?? (k === 'y' ? 4 : k === 'blur' ? 12 : 0)}
                  onChange={(e) => patch({ boxShadowCustom: { ...(adv.boxShadowCustom || {}), [k]: Number(e.target.value) } })}
                  className="w-full border border-gray-200 rounded px-1.5 py-0.5 text-[11px] bg-white mt-0.5"
                />
              </label>
            ))}
            <label className="col-span-2 text-[10px] text-gray-500">
              Color
              <input
                type="text"
                value={adv.boxShadowCustom?.color || 'rgba(15, 23, 42, 0.15)'}
                onChange={(e) => patch({ boxShadowCustom: { ...(adv.boxShadowCustom || {}), color: e.target.value } })}
                className="w-full border border-gray-200 rounded px-1.5 py-0.5 text-[11px] font-mono bg-white mt-0.5"
              />
            </label>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-[11px] text-gray-500">
            <span>Opacity</span>
            <span>{Math.round((adv.opacity ?? 1) * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={adv.opacity ?? 1}
            onChange={(e) => patch({ opacity: Number(e.target.value) })}
            className="w-full accent-blue-600"
          />
        </div>
        <div className="border-t border-gray-100 pt-2 mt-1 space-y-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600">Hover Effects</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-gray-500">
              Scale (e.g. 1.03)
              <input
                type="text"
                placeholder="1"
                value={adv.hoverScale || ''}
                onChange={(e) => patch({ hoverScale: e.target.value })}
                className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
              />
            </label>
            <label className="text-[10px] text-gray-500">
              Lift Y (e.g. -4px)
              <input
                type="text"
                placeholder="0px"
                value={adv.hoverTranslateY || ''}
                onChange={(e) => patch({ hoverTranslateY: e.target.value })}
                className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-gray-500">
              Transition (ms)
              <input
                type="number"
                min="0"
                max="2000"
                step="50"
                value={adv.transitionDuration ?? 200}
                onChange={(e) => patch({ transitionDuration: Number(e.target.value) })}
                className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
              />
            </label>
            <label className="text-[10px] text-gray-500">
              Hover Shadow
              <select
                value={adv.hoverShadowPreset || 'none'}
                onChange={(e) => patch({ hoverShadowPreset: e.target.value })}
                className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
              >
                {BOX_SHADOW_OPTIONS.filter((o) => o.value !== 'custom').map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
          <TokenColorInput label="Hover Background" value={adv.hoverBgColor || ''} onChange={(v) => patch({ hoverBgColor: v })} />
        </div>
      </Accordion>

      <Accordion title="Position & Overflow">
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] text-gray-500">
            Position
            <select
              value={adv.position || 'static'}
              onChange={(e) => patch({ position: e.target.value })}
              className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
            >
              <option value="static">Static</option>
              <option value="relative">Relative</option>
              <option value="sticky">Sticky</option>
            </select>
          </label>
          <label className="text-[10px] text-gray-500">
            Z-Index
            <input
              type="number"
              placeholder="auto"
              value={adv.zIndex ?? ''}
              onChange={(e) => patch({ zIndex: e.target.value })}
              className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
            />
          </label>
        </div>
        <label className="text-[10px] text-gray-500">
          Overflow
          <select
            value={adv.overflow || 'visible'}
            onChange={(e) => patch({ overflow: e.target.value })}
            className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] bg-white mt-0.5"
          >
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
            <option value="auto">Auto</option>
          </select>
        </label>
      </Accordion>

      <Accordion title="Attributes & Custom CSS">
        <label className="flex flex-col gap-1 text-[11px] text-gray-500">
          <span>CSS ID</span>
          <input
            type="text"
            value={adv.cssId || ''}
            placeholder="my-element-id"
            onChange={(e) => patch({ cssId: e.target.value.replace(/^#/, '') })}
            className="w-full border border-gray-200 rounded-md px-2 py-1 text-[11px] font-mono bg-white"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px] text-gray-500">
          <span>CSS Classes</span>
          <input
            type="text"
            value={adv.cssClasses || ''}
            placeholder="card-highlight shadow-glow"
            onChange={(e) => patch({ cssClasses: e.target.value })}
            className="w-full border border-gray-200 rounded-md px-2 py-1 text-[11px] font-mono bg-white"
          />
        </label>
        {configStyles.filter((g) => g.selectorType === 'class' && g.selector).length > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-[10px] text-gray-400">Theme Style Classes:</span>
            <div className="flex flex-wrap gap-1">
              {configStyles
                .filter((g) => g.selectorType === 'class' && g.selector)
                .map((g) => {
                  const active = currentClasses.includes(g.selector);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => toggleThemeClass(g.selector)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${
                        active ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold' : 'border-gray-200 bg-gray-50 text-gray-600'
                      }`}
                    >
                      .{g.selector}
                    </button>
                  );
                })}
            </div>
          </div>
        )}
        <label className="flex flex-col gap-1 text-[11px] text-gray-500">
          <span>Custom CSS</span>
          <textarea
            rows={4}
            value={adv.customCss || ''}
            placeholder={'selector {\n  backdrop-filter: blur(8px);\n}'}
            onChange={(e) => patch({ customCss: e.target.value })}
            className="w-full border border-gray-200 rounded-md p-2 text-[11px] font-mono bg-slate-900 text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <span className="text-[9px] text-gray-400">Use <code className="font-mono">selector</code> to target this element.</span>
        </label>
      </Accordion>

      <button
        type="button"
        onClick={() => onChange({})}
        className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-[11px] font-medium text-gray-600 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-colors"
      >
        <RotateCcw size={12} />
        Reset Advanced Styles
      </button>
    </div>
  );
}

