import { Fragment, useEffect, useState, useMemo } from 'react';
import ImageUploadField from './ImageUploadField';
import useBuilderStore from '../store/builderStore';
import { authenticatedFetch } from '../utils/api';
import { FONT_OPTIONS } from "../utils/fonts";
import FontUpload from "./FontUpload";
import { createFontData, loadCustomFont } from "../utils/fontManager";
import { registerFont } from "../utils/fontLoader";
import AdvancedStylePanel from './AdvancedStylePanel';
import { hasAdvancedStyle } from '../utils/advancedStyle';
import {
  ResponsiveFontSizeControl,
  ResponsiveFontWeightControl,
  ResponsiveLineHeightControl,
} from './ResponsiveTypographyControls';
import { ANIMATION_OPTIONS } from '../utils/componentAnimations';
import {
  addGeneratedJsxListItem,
  inspectGeneratedJsx,
  removeGeneratedJsxListItem,
  replaceJsxTextRange,
  replaceJsxRange,
  setGeneratedJsxGap,
  setGeneratedJsxGridColumns,
} from '../utils/jsxConfigurator';

/* ── Primitive UI controls ─────────────────────────────────────────── */
const Section = ({ title, children }) => (
  <div className="border-b border-gray-100 pb-4 mb-4 last:border-0 last:mb-0 last:pb-0">
    <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest mb-3">{title}</p>
    <div className="flex flex-col gap-3">{children}</div>
  </div>
);

const Field = ({ label, children }) => (
  <div className="flex flex-col gap-1">
    <label className="text-[11px] text-gray-500">{label}</label>
    {children}
  </div>
);

const Inp = ({ value, onChange, type = 'text', min, max, placeholder, ariaLabel }) => (
  <input type={type} aria-label={ariaLabel} value={value ?? ''} onChange={(e) => onChange(e.target.value)} min={min} max={max} placeholder={placeholder}
    className="w-full border border-gray-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white" />
);

const THEME_COLOR_TOKENS = [
  { key: 'primary', label: 'Primary', varName: 'var(--theme-primary)' },
  { key: 'secondary', label: 'Secondary', varName: 'var(--theme-secondary)' },
  { key: 'surface', label: 'Surface', varName: 'var(--theme-surface)' },
  { key: 'background', label: 'Background', varName: 'var(--theme-bg)' },
  { key: 'text', label: 'Text', varName: 'var(--theme-text)' },
  { key: 'textMuted', label: 'Muted', varName: 'var(--theme-text-muted)' },
];

const ColorPicker = ({ value, onChange }) => {
  const activeTheme = useBuilderStore((s) => s.activeTheme);
  const colors = activeTheme?.configJson?.colors || {};

  const matchedToken = THEME_COLOR_TOKENS.find(
    (t) => value === t.varName || value === t.key
  );

  const getComputedColor = (token) => colors[token.key] || '#000000';

  return (
    <div className="flex flex-col gap-1.5">
      {/* Theme tokens quick selection */}
      <div className="flex items-center gap-1 flex-wrap">
        {THEME_COLOR_TOKENS.map((token) => {
          const isSelected = matchedToken?.varName === token.varName;
          const bg = getComputedColor(token);
          return (
            <button
              type="button"
              key={token.key}
              onClick={() => onChange(token.varName)}
              title={`${token.label} Token (${bg})`}
              className={`h-5 px-1.5 rounded flex items-center gap-1 text-[10px] border transition-all ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 text-blue-700 font-semibold shadow-xs'
                  : 'border-gray-200 hover:border-gray-300 bg-white text-gray-600'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/10 shrink-0"
                style={{ backgroundColor: bg }}
              />
              <span>{token.label}</span>
            </button>
          );
        })}
      </div>

      {/* Custom color input or current value */}
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={
            matchedToken
              ? getComputedColor(matchedToken)
              : /^#[0-9a-f]{6}$/i.test(value)
              ? value
              : '#000000'
          }
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded cursor-pointer border border-gray-200 p-0.5 shrink-0"
        />
        <input
          type="text"
          value={value || ''}
          placeholder="e.g. var(--theme-primary) or #000"
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 border border-gray-200 rounded-md px-2 py-1 text-[11px] font-mono focus:outline-none focus:ring-2 focus:ring-blue-300"
        />
      </div>
      {matchedToken && (
        <span className="text-[10px] text-blue-600 font-medium">
          Linked to Theme {matchedToken.label} token
        </span>
      )}
    </div>
  );
};

const Sel = ({ value, onChange, options }) => (
  <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}
    className="w-full border border-gray-200 rounded-md px-2.5 py-1.5 text-[10px] focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white">
    {options.map(({ value: v, label }) => <option key={v} value={v}>{label}</option>)}
  </select>
);

const Toggle = ({ checked, onChange, label }) => (
  <label className="flex items-center justify-between cursor-pointer select-none">
    <span className="text-xs text-gray-600">{label}</span>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={`w-8 h-4 rounded-full transition-colors duration-150 relative shrink-0 ${checked ? 'bg-blue-500' : 'bg-gray-200'}`}>
      <span
        aria-hidden="true"
        className="absolute left-0.5 top-0.5 h-3 w-3 rounded-full bg-white shadow transition-transform duration-150"
        style={{ transform: checked ? 'translateX(16px)' : 'translateX(0)' }}
      />
    </button>
  </label>
);

const Textarea = ({ value, onChange, rows = 3 }) => (
  <textarea value={value ?? ''} onChange={(e) => onChange(e.target.value)} rows={rows}
    className="w-full border border-gray-200 rounded-md px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300 resize-y bg-white" />
);

/* ── Per-type panels ─────────────────────────────────────────────────── */
function ButtonProps({ el, update }) {
  return (
    <>
      <Section title="Content">
        <Field label="Label"><Inp value={el.label} onChange={(v) => update({ label: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <ResponsiveFontSizeControl
          value={el.fontSize}
          onChange={(v) => update({ fontSize: v })}
          label="Font size"
          min={10}
          max={32}
        />
        <ResponsiveFontWeightControl
          value={el.fontWeight}
          onChange={(v) => update({ fontWeight: v })}
          label="Font weight"
        />
        <ResponsiveLineHeightControl
          value={el.lineHeight}
          onChange={(v) => update({ lineHeight: v })}
          label="Line height"
          min={0.8}
          max={2.5}
        />
        <Field label="Rounded">
          <Sel value={el.rounded} onChange={(v) => update({ rounded: v })}
            options={[{value:'none',label:'None'},{value:'sm',label:'Small'},{value:'md',label:'Medium'},{value:'lg',label:'Large'},{value:'full',label:'Full'}]} />
        </Field>
        <Field label="Padding">
          <Sel value={el.padding} onChange={(v) => update({ padding: v })}
            options={[{value:'sm',label:'Small'},{value:'md',label:'Medium'},{value:'lg',label:'Large'}]} />
        </Field>
      </Section>
    </>
  );
}

function TextProps({ el, update }) {
  return (
    <>
      <Section title="Content">
        <Field label="Text"><Textarea value={el.label} onChange={(v) => update({ label: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <ResponsiveFontSizeControl
          value={el.fontSize}
          onChange={(v) => update({ fontSize: v })}
          label="Font size"
          min={10}
          max={72}
        />
        <ResponsiveFontWeightControl
          value={el.fontWeight}
          onChange={(v) => update({ fontWeight: v })}
          label="Font weight"
        />
        <ResponsiveLineHeightControl
          value={el.lineHeight}
          onChange={(v) => update({ lineHeight: v })}
          label="Line height"
          min={0.8}
          max={2.5}
        />
        <Field label="Align">
          <Sel value={el.align} onChange={(v) => update({ align: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
      </Section>
    </>
  );
}

function HeadingProps({ el, update }) {
  return (
    <>
      <Section title="Content">
        <Field label="Text"><Inp value={el.label} onChange={(v) => update({ label: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="HTML tag">
          <Sel value={el.tag || 'h2'} onChange={(v) => update({ tag: v })}
            options={['h1','h2','h3','h4','h5','h6'].map((t) => ({ value: t, label: t.toUpperCase() }))} />
        </Field>
        <Field label="Color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <ResponsiveFontSizeControl
          value={el.fontSize}
          onChange={(v) => update({ fontSize: v })}
          label="Font size"
          min={14}
          max={96}
        />
        <ResponsiveFontWeightControl
          value={el.fontWeight}
          onChange={(v) => update({ fontWeight: v })}
          label="Font weight"
        />
        <ResponsiveLineHeightControl
          value={el.lineHeight}
          onChange={(v) => update({ lineHeight: v })}
          label="Line height"
          min={0.8}
          max={2.5}
        />
        <Field label="Align">
          <Sel value={el.align} onChange={(v) => update({ align: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
      </Section>
    </>
  );
}

function InputProps({ el, update }) {
  return (
    <Section title="Content">
      <Field label="Label"><Inp value={el.label} onChange={(v) => update({ label: v })} /></Field>
      <Field label="Placeholder"><Inp value={el.placeholder} onChange={(v) => update({ placeholder: v })} /></Field>
      <Field label="Input type">
        <Sel value={el.type} onChange={(v) => update({ type: v })}
          options={[{value:'text',label:'Text'},{value:'email',label:'Email'},{value:'number',label:'Number'},{value:'password',label:'Password'},{value:'url',label:'URL'}]} />
      </Field>
      <ResponsiveFontSizeControl value={el.fontSize} onChange={(v) => update({ fontSize: v })} label="Label font size" min={10} max={24} />
      <ResponsiveFontWeightControl value={el.fontWeight} onChange={(v) => update({ fontWeight: v })} label="Label font weight" />
      <ResponsiveLineHeightControl value={el.lineHeight} onChange={(v) => update({ lineHeight: v })} label="Label line height" />
    </Section>
  );
}

function RadioProps({ el, update }) {
    return (
        <>
            <Section title="Radio">

                <Field label="Label">
                    <Inp
                        value={el.label}
                        onChange={(v) =>
                            update({ label: v })
                        }
                    />
                </Field>

                <Field label="Group Name">
                    <Inp
                        value={el.group}
                        onChange={(v) =>
                            update({ group: v })
                        }
                    />
                </Field>

                <Field label="Value">
                    <Inp
                        value={el.value}
                        onChange={(v) =>
                            update({ value: v })
                        }
                    />
                </Field>

                <Field label="Accent color">
                    <ColorPicker
                        value={el.color}
                        onChange={(v) =>
                            update({ color: v })
                        }
                    />
                </Field>

                <Field label="Text color">
                    <ColorPicker
                        value={el.textColor || 'var(--theme-text)'}
                        onChange={(v) =>
                            update({ textColor: v })
                        }
                    />
                </Field>

                <Field label="Selected">
                    <input
                        type="checkbox"
                        checked={el.checked}
                        onChange={(e) =>
                            update({
                                checked: e.target.checked,
                            })
                        }
                    />
                </Field>

                <ResponsiveFontSizeControl
                  value={el.fontSize}
                  onChange={(v) => update({ fontSize: v })}
                  label="Font size"
                  min={10}
                  max={48}
                />

                <ResponsiveFontWeightControl
                  value={el.fontWeight}
                  onChange={(v) => update({ fontWeight: v })}
                  label="Font weight"
                />

                <ResponsiveLineHeightControl
                  value={el.lineHeight}
                  onChange={(v) => update({ lineHeight: v })}
                  label="Line height"
                  min={0.8}
                  max={2.5}
                />

                <Field label="Alignment">
                  <Sel
                    value={el.align}
                    onChange={(v) => update({ align: v })}
                    options={[
                      { value: "left", label: "Left" },
                      { value: "center", label: "Center" },
                      { value: "right", label: "Right" },
                    ]}
                  />
                </Field>

            </Section>
        </>
    );
}

function ImageProps({ el, update }) {
  return (
    <>
      <Section title="Content">
        <Field label="Image"><ImageUploadField value={el.src} onChange={(v) => update({ src: v })} placeholder="https://image.jpg" /></Field>
        <Field label="Alt text"><Inp value={el.alt} onChange={(v) => update({ alt: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Width (%)"><Inp type="number" value={el.width ?? 100} onChange={(v) => update({ width: Math.max(1, Math.min(100, Number(v) || 100)) })} min={1} max={100} /></Field>
        <Field label="Height (px, optional)"><Inp type="number" value={el.height} onChange={(v) => update({ height: v === '' ? '' : Math.max(1, Number(v) || 1) })} min={1} placeholder="Auto" /></Field>
        <Field label="Rounded">
          <Sel value={el.rounded} onChange={(v) => update({ rounded: v })}
            options={[{value:'none',label:'None'},{value:'sm',label:'Small'},{value:'md',label:'Medium'},{value:'lg',label:'Large'},{value:'full',label:'Circle'}]} />
        </Field>
        <Field label="Object fit">
          <Sel value={el.objectFit} onChange={(v) => update({ objectFit: v })}
            options={[{value:'cover',label:'Cover'},{value:'contain',label:'Contain'},{value:'fill',label:'Fill'}]} />
        </Field>
      </Section>
      <AnimationProps el={el} update={update} />
    </>
  );
}

function AnimationProps({ el, update }) {
  return (
    <Section title="Entrance animation">
      <Field label="Effect">
        <Sel value={el.animation || 'none'} onChange={(v) => update({ animation: v })} options={ANIMATION_OPTIONS} />
      </Field>
      {el.animation && el.animation !== 'none' && (
        <>
          <Field label="Duration (seconds)"><Inp type="number" value={el.animationDuration ?? 0.6} onChange={(v) => update({ animationDuration: Math.max(0.1, Math.min(10, Number(v) || 0.1)) })} min={0.1} max={10} /></Field>
          <Field label="Delay (seconds)"><Inp type="number" value={el.animationDelay ?? 0} onChange={(v) => update({ animationDelay: Math.max(0, Math.min(10, Number(v) || 0)) })} min={0} max={10} /></Field>
        </>
      )}
    </Section>
  );
}

function ImageTextProps({ el, update }) {
  return (
    <>
      <Section title="Image">
        <Field label="Image"><ImageUploadField value={el.src} onChange={(v) => update({ src: v })} placeholder="https://image.jpg" /></Field>
        <Field label="Alt text"><Inp value={el.alt} onChange={(v) => update({ alt: v })} /></Field>
        <Field label="Image position">
          <Sel value={el.imagePosition || 'left'} onChange={(v) => update({ imagePosition: v })} options={[{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }]} />
        </Field>
        <Field label="Object fit">
          <Sel value={el.objectFit || 'cover'} onChange={(v) => update({ objectFit: v })} options={[{ value: 'cover', label: 'Cover' }, { value: 'contain', label: 'Contain' }, { value: 'fill', label: 'Fill' }]} />
        </Field>
      </Section>
      <Section title="Content">
        <Field label="Heading"><Inp value={el.title} onChange={(v) => update({ title: v })} /></Field>
        <Field label="Text"><Textarea value={el.text} onChange={(v) => update({ text: v })} rows={4} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
      </Section>
      <AnimationProps el={el} update={update} />
    </>
  );
}

function CarouselProps({ el, update }) {
  const slides = Array.isArray(el.slides) ? el.slides : [];
  const updateSlide = (index, patch) => {
    update({ slides: slides.map((slide, slideIndex) => slideIndex === index ? { ...slide, ...patch } : slide) });
  };
  const addSlide = () => update({
    slides: [...slides, { image: '', alt: `Slide ${slides.length + 1}`, title: `Slide ${slides.length + 1}`, text: '' }],
  });
  const removeSlide = (index) => update({ slides: slides.filter((_, slideIndex) => slideIndex !== index) });

  return (
    <>
      <Section title="Slides">
        {slides.map((slide, index) => (
          <div key={index} className="rounded-lg border border-gray-200 p-2.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-medium text-gray-600">Slide {index + 1}</span>
              <button type="button" onClick={() => removeSlide(index)} aria-label={`Remove slide ${index + 1}`} className="rounded p-1 text-gray-400 hover:bg-rose-50 hover:text-rose-600">
                Remove
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <Field label="Image"><ImageUploadField value={slide.image} onChange={(v) => updateSlide(index, { image: v })} placeholder="https://image.jpg" /></Field>
              <Field label="Alt text"><Inp value={slide.alt} onChange={(v) => updateSlide(index, { alt: v })} /></Field>
              <Field label="Heading"><Inp value={slide.title} onChange={(v) => updateSlide(index, { title: v })} /></Field>
              <Field label="Description"><Textarea value={slide.text} onChange={(v) => updateSlide(index, { text: v })} rows={2} /></Field>
            </div>
          </div>
        ))}
        <button type="button" onClick={addSlide} className="rounded-md border border-dashed border-blue-300 px-3 py-2 text-xs font-medium text-blue-700 hover:bg-blue-50">
          Add slide
        </button>
      </Section>
      <Section title="Controls">
        <Field label="Active slide width (%)">
          <Sel
            value={String(el.slideWidth ?? 30)}
            onChange={(v) => update({ slideWidth: Number(v) })}
            options={Array.from({ length: 10 }, (_, index) => {
              const value = (index + 1) * 10;
              return { value: String(value), label: `${value}%${value === 100 ? ' (Full width)' : ''}` };
            })}
          />
        </Field>
        <Field label="Text alignment">
          <Sel
            value={el.textAlign || 'left'}
            onChange={(v) => update({ textAlign: v })}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Center' },
              { value: 'right', label: 'Right' },
            ]}
          />
        </Field>
        <Toggle checked={!!el.textOverlay} onChange={(v) => update({ textOverlay: v })} label="Overlay text on image" />
        {el.textOverlay && (
          <Field label="Overlay position">
            <Sel
              value={el.textOverlayPosition || 'bottom-left'}
              onChange={(v) => update({ textOverlayPosition: v })}
              options={[
                { value: 'top-left', label: 'Top left' },
                { value: 'top-center', label: 'Top center' },
                { value: 'top-right', label: 'Top right' },
                { value: 'center-left', label: 'Center left' },
                { value: 'center', label: 'Center' },
                { value: 'center-right', label: 'Center right' },
                { value: 'bottom-left', label: 'Bottom left' },
                { value: 'bottom-center', label: 'Bottom center' },
                { value: 'bottom-right', label: 'Bottom right' },
              ]}
            />
          </Field>
        )}
        <Field label="Gap between slides (px)">
          <Inp
            type="number"
            value={el.slideGap ?? 16}
            onChange={(v) => update({ slideGap: Math.max(0, Math.min(64, Number(v) || 0)) })}
            min={0}
            max={64}
          />
        </Field>
        <Toggle checked={el.activeScale !== false} onChange={(v) => update({ activeScale: v ? (el.activeScaleValue ?? 1.06) : false })} label="Enlarge active slide" />
        {el.activeScale !== false && (
          <Field label="Active slide scale">
            <Sel
              value={String(el.activeScaleValue ?? (typeof el.activeScale === 'number' ? el.activeScale : 1.06))}
              onChange={(v) => update({ activeScaleValue: Number(v), activeScale: true })}
              options={[
                { value: '1.02', label: '2% larger' },
                { value: '1.04', label: '4% larger' },
                { value: '1.06', label: '6% larger' },
                { value: '1.08', label: '8% larger' },
                { value: '1.1', label: '10% larger' },
                { value: '1.15', label: '15% larger' },
                { value: '1.2', label: '20% larger' },
              ]}
            />
          </Field>
        )}
        <Toggle checked={el.activeBorder !== false} onChange={(v) => update({ activeBorder: v })} label="Border active slide" />
        {el.activeBorder !== false && (
          <Field label="Active slide border color">
            <ColorPicker value={el.activeBorderColor || '#2563eb'} onChange={(v) => update({ activeBorderColor: v })} />
          </Field>
        )}
        <Toggle checked={el.activeHighlight !== false} onChange={(v) => update({ activeHighlight: v })} label="Highlight active slide" />
        <Section title="Responsive controls">
          {['desktop', 'tablet', 'mobile'].map((device) => (
            <Fragment key={device}>
              <Toggle
                checked={el.showArrowsByDevice?.[device] ?? (el.showArrows !== false)}
                onChange={(v) => update({ showArrowsByDevice: { ...el.showArrowsByDevice, [device]: v } })}
                label={`Show arrows on ${device}`}
              />
              <Toggle
                checked={el.showDotsByDevice?.[device] ?? (el.showDots !== false)}
                onChange={(v) => update({ showDotsByDevice: { ...el.showDotsByDevice, [device]: v } })}
                label={`Show pagination dots on ${device}`}
              />
            </Fragment>
          ))}
        </Section>
        <Toggle checked={!!el.autoPlay} onChange={(v) => update({ autoPlay: v })} label="Auto play" />
        {el.autoPlay && <Field label="Autoplay interval (seconds)"><Inp type="number" value={el.interval ?? 5} onChange={(v) => update({ interval: Math.max(1, Math.min(60, Number(v) || 1)) })} min={1} max={60} /></Field>}
        <Field label="Slide transition">
          <Sel value={el.transition || 'slide'} onChange={(v) => update({ transition: v })} options={[{ value: 'slide', label: 'Slide' }, { value: 'fade', label: 'Fade' }]} />
        </Field>
        <Field label="Transition speed (seconds)"><Inp type="number" value={el.transitionDuration ?? 0.5} onChange={(v) => update({ transitionDuration: Math.max(0.1, Math.min(3, Number(v) || 0.1)) })} min={0.1} max={3} /></Field>
      </Section>
      <AnimationProps el={el} update={update} />
    </>
  );
}

function CardProps({ el, update }) {
  return (
    <>
      <Section title="Image">
        <Field label="Card image"><ImageUploadField value={el.image} onChange={(v) => update({ image: v })} placeholder="https://image.jpg" /></Field>
        {el.image && <Field label="Alt text"><Inp value={el.imageAlt} onChange={(v) => update({ imageAlt: v })} /></Field>}
      </Section>
      <Section title="Content">
        <Field label="Title"><Inp value={el.title} onChange={(v) => update({ title: v })} /></Field>
        <ResponsiveFontSizeControl value={el.titleFontSize} onChange={(v) => update({ titleFontSize: v })} label="Title font size" min={12} max={96} />
        <ResponsiveFontWeightControl value={el.titleFontWeight} onChange={(v) => update({ titleFontWeight: v })} label="Title font weight" />
        <ResponsiveLineHeightControl value={el.titleLineHeight} onChange={(v) => update({ titleLineHeight: v })} label="Title line height" min={0.8} max={2.5} />
        <Field label="Subtitle"><Textarea value={el.subtitle} onChange={(v) => update({ subtitle: v })} rows={2} /></Field>
        <ResponsiveFontSizeControl value={el.subtitleFontSize} onChange={(v) => update({ subtitleFontSize: v })} label="Subtitle font size" min={10} max={48} />
        <ResponsiveFontWeightControl value={el.subtitleFontWeight} onChange={(v) => update({ subtitleFontWeight: v })} label="Subtitle font weight"  />
        <ResponsiveLineHeightControl value={el.subtitleLineHeight} onChange={(v) => update({ subtitleLineHeight: v })} label="Subtitle line height" min={0.8} max={2.5} />
      </Section>
      <Section title="Call to action">
        <Field label="Button label (leave blank to hide)"><Inp value={el.ctaLabel} onChange={(v) => update({ ctaLabel: v })} placeholder="Learn more" /></Field>
        <ResponsiveFontSizeControl value={el.ctaFontSize} onChange={(v) => update({ ctaFontSize: v })} label="Button font size" min={10} max={24} />
        <ResponsiveFontWeightControl value={el.ctaFontWeight} onChange={(v) => update({ ctaFontWeight: v })} label="Button font weight" />
        <ResponsiveLineHeightControl value={el.ctaLineHeight} onChange={(v) => update({ ctaLineHeight: v })} label="Button line height" min={0.8} max={2.5} />
        {el.ctaLabel && (
          <>
            <Field label="Button background"><ColorPicker value={el.ctaBg} onChange={(v) => update({ ctaBg: v })} /></Field>
            <Field label="Button text color"><ColorPicker value={el.ctaColor} onChange={(v) => update({ ctaColor: v })} /></Field>
          </>
        )}
        <Field label="Button rounded">
          <Sel value={el.ctaRounded || 'md'} onChange={(v) => update({ ctaRounded: v })}
            options={[{value:'none',label:'None'},{value:'sm',label:'Small'},{value:'md',label:'Medium'},{value:'lg',label:'Large'},{value:'full',label:'Full'}]} />
        </Field>
        <Field label="Link URL"><Inp value={el.link} onChange={(v) => update({ link: v })} placeholder="https://... or /page" /></Field>
        <p className="text-[10px] text-gray-400 leading-relaxed">
          The whole card links to this URL when clicked. The button (if set) is purely visual styling on top.
        </p>
      </Section>
      <Section title="Style">
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
      </Section>
      <Section title="Layout">
        <Field label="Alignment">
          <Sel value={el.align || 'center'} onChange={(v) => update({ align: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
      </Section>
    </>
  );
}

function BadgeProps({ el, update }) {
  return (
    <>
      <Section title="Content">
        <Field label="Label"><Inp value={el.label} onChange={(v) => update({ label: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <ResponsiveFontSizeControl value={el.fontSize} onChange={(v) => update({ fontSize: v })} label="Font size" min={10} max={24} />
        <ResponsiveFontWeightControl value={el.fontWeight} onChange={(v) => update({ fontWeight: v })} label="Font weight" />
        <ResponsiveLineHeightControl value={el.lineHeight} onChange={(v) => update({ lineHeight: v })} label="Line height" />
      </Section>
    </>
  );
}

function DividerProps({ el, update }) {
  return (
    <Section title="Style">
      <Field label="Color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
      <Field label="Thickness"><Inp type="number" value={el.thickness} onChange={(v) => update({ thickness: +v })} min={1} max={8} /></Field>
    </Section>
  );
}

const toDefaultSlugUrl = (label) => {
  const slug = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `/${slug}` : '/';
};

function NavbarProps({ el, update, guestMode = false }) {
  const [publishedPages, setPublishedPages] = useState([]);

  useEffect(() => {
    if (guestMode) return undefined;

    let active = true;
    authenticatedFetch('/api/pages?status=PUBLISHED')
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((json) => {
        if (active && Array.isArray(json.data)) {
          setPublishedPages(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [guestMode]);

  const menuLabels = (el.links || '')
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);

  const linkUrls = el.linkUrls && typeof el.linkUrls === 'object' ? el.linkUrls : {};

  const getMenuUrl = (label) => {
    if (linkUrls[label] !== undefined) {
      return linkUrls[label];
    }
    const labelLower = label.toLowerCase().trim();
    const defaultSlug = toDefaultSlugUrl(label).replace(/^\/+/, '');
    const matchedPublished = publishedPages.find(
      (p) =>
        String(p.name || '').toLowerCase().trim() === labelLower ||
        String(p.slug || '').toLowerCase().trim() === defaultSlug
    );
    return matchedPublished ? `/${matchedPublished.slug}` : toDefaultSlugUrl(label);
  };

  const handleUrlChange = (label, nextUrl) => {
    const normalized = nextUrl.trim()
      ? nextUrl.trim().startsWith('/') || nextUrl.trim().startsWith('http')
        ? nextUrl.trim()
        : `/${nextUrl.trim()}`
      : '';
    update({
      linkUrls: {
        ...linkUrls,
        [label]: normalized,
      },
    });
  };

  return (
    <>
      <Section title="Logo">
        <Field label="Brand name"><Inp value={el.brand} onChange={(v) => update({ brand: v })} /></Field>
        <Field label="Logo image"><ImageUploadField value={el.logoUrl} onChange={(v) => update({ logoUrl: v })} placeholder="https://logo.png" /></Field>
        <Field label="Logo position">
          <Sel value={el.logoAlign || 'left'} onChange={(v) => update({ logoAlign: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
      </Section>
      <Section title="Navigation">
        <Field label="Links (comma separated)"><Inp value={el.links} onChange={(v) => update({ links: v })} placeholder="Home, About Us, Contact Us" /></Field>

        {menuLabels.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-1">
            <div className="grid grid-cols-[1fr_1.2fr] gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              <span>Menu Label</span>
              <span>Page URL</span>
            </div>
            <div className="flex flex-col gap-2 rounded-lg border border-gray-100 bg-gray-50/70 p-2">
              {menuLabels.map((label) => {
                const currentUrl = getMenuUrl(label);
                return (
                  <div key={label} className="flex flex-col gap-1 border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                    <div className="grid grid-cols-[1fr_1.2fr] items-center gap-1.5">
                      <span className="truncate text-[11px] font-medium text-gray-700" title={label}>
                        {label}
                      </span>
                      <input
                        type="text"
                        value={currentUrl}
                        onChange={(e) => handleUrlChange(label, e.target.value)}
                        placeholder={toDefaultSlugUrl(label)}
                        className="w-full rounded border border-gray-200 bg-white px-2 py-1 font-mono text-[11px] text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                    </div>
                    {publishedPages.length > 0 && (
                      <select
                        value={publishedPages.some((p) => `/${p.slug}` === currentUrl) ? currentUrl : ''}
                        onChange={(e) => {
                          if (e.target.value) handleUrlChange(label, e.target.value);
                        }}
                        aria-label={`Select published page for ${label}`}
                        className="w-full rounded border border-gray-200 bg-white px-1.5 py-1 text-[10px] text-gray-500 focus:outline-none focus:ring-1 focus:ring-blue-400"
                      >
                        <option value="">Select published page slug...</option>
                        {publishedPages.map((p) => (
                          <option key={p.id} value={`/${p.slug}`}>
                            {p.name} (/{p.slug})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <Field label="Submenus (JSON)">
          <Textarea value={el.submenus} onChange={(v) => update({ submenus: v })} rows={3} />
          <p className="text-[10px] text-gray-400 leading-relaxed mt-1">
            Format: {`{"Features":"Analytics,Reports","Pricing":"Starter,Pro"}`}
          </p>
        </Field>
      </Section>
      <Section title="Style">
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <ResponsiveFontSizeControl value={el.fontSize} onChange={(v) => update({ fontSize: v })} label="Text font size" min={10} max={24} />
        <ResponsiveFontWeightControl value={el.fontWeight} onChange={(v) => update({ fontWeight: v })} label="Text font weight" />
        <ResponsiveLineHeightControl value={el.lineHeight} onChange={(v) => update({ lineHeight: v })} label="Text line height" min={0.8} max={2.5} />
        <Toggle checked={el.shadow} onChange={(v) => update({ shadow: v })} label="Drop shadow" />
      </Section>
    </>
  );
}

function HeroProps({ el, update }) {
  const verticalPadding = el.verticalPadding || {
    desktop: 8,
    tablet: 6,
    mobile: 4,
  };

  const horizontalPadding = el.horizontalPadding || {
    desktop: 8,
    tablet: 6,
    mobile: 4,
  };
  return (
    <>
      <Section title="Heading">
        <Field label="Title text"><Inp value={el.title} onChange={(v) => update({ title: v })} /></Field>
        <ResponsiveFontSizeControl value={el.titleSize} onChange={(v) => update({ titleSize: v })} label="Title font size" min={16} max={96} />
        <ResponsiveFontWeightControl value={el.titleWeight} onChange={(v) => update({ titleWeight: v })} label="Title font weight" />
        <ResponsiveLineHeightControl value={el.titleLineHeight} onChange={(v) => update({ titleLineHeight: v })} label="Title line height" min={0.8} max={2.5} />
        <Field label="HTML tag">
          <Sel value={el.titleTag || 'h1'} onChange={(v) => update({ titleTag: v })}
            options={['h1','h2','h3','h4'].map((t) => ({ value: t, label: t.toUpperCase() }))} />
        </Field>
        <Field label="Title color"><ColorPicker value={el.titleColor} onChange={(v) => update({ titleColor: v })} /></Field>
      </Section>
      <Section title="Subtitle">
        <Field label="Subtitle text"><Textarea value={el.subtitle} onChange={(v) => update({ subtitle: v })} rows={2} /></Field>
        <Field label="Subtitle color"><ColorPicker value={el.subtitleColor} onChange={(v) => update({ subtitleColor: v })} /></Field>
        <ResponsiveFontSizeControl value={el.subtitleSize} onChange={(v) => update({ subtitleSize: v })} label="Subtitle font size" min={12} max={48} />
        <ResponsiveFontWeightControl value={el.subtitleFontWeight} onChange={(v) => update({ subtitleFontWeight: v })} label="Subtitle font weight" />
        <ResponsiveLineHeightControl value={el.subtitleLineHeight} onChange={(v) => update({ subtitleLineHeight: v })} label="Subtitle line height" min={0.8} max={2.5} />
      </Section>
      <Section title="CTA Button">
        <Field label="Button label"><Inp value={el.ctaLabel} onChange={(v) => update({ ctaLabel: v })} /></Field>
        <Field label="Button background"><ColorPicker value={el.ctaBg} onChange={(v) => update({ ctaBg: v })} /></Field>
        <Field label="Button text color"><ColorPicker value={el.ctaColor} onChange={(v) => update({ ctaColor: v })} /></Field>
        <ResponsiveFontSizeControl value={el.ctaSize} onChange={(v) => update({ ctaSize: v })} label="Button font size" min={11} max={24} />
        <ResponsiveFontWeightControl value={el.ctaFontWeight} onChange={(v) => update({ ctaFontWeight: v })} label="Button font weight" />
        <ResponsiveLineHeightControl value={el.ctaLineHeight} onChange={(v) => update({ ctaLineHeight: v })} label="Button line height" min={0.8} max={2.5} />
        <Field label="Button rounded">
          <Sel value={el.ctaRounded || 'md'} onChange={(v) => update({ ctaRounded: v })}
            options={[{value:'none',label:'None'},{value:'sm',label:'Small'},{value:'md',label:'Medium'},{value:'lg',label:'Large'},{value:'full',label:'Full'}]} />
        </Field>
      </Section>
      <Section title="Background">
        <Field label="Background color (fallback)"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="🖥️ Desktop image"><ImageUploadField value={el.bgImageDesktop} onChange={(v) => update({ bgImageDesktop: v })} placeholder="https://image.jpg" /></Field>
        <Field label="📱 Tablet image"><ImageUploadField value={el.bgImageTablet} onChange={(v) => update({ bgImageTablet: v })} placeholder="Falls back to desktop" /></Field>
        <Field label="📱 Mobile image"><ImageUploadField value={el.bgImageMobile} onChange={(v) => update({ bgImageMobile: v })} placeholder="Falls back to tablet/desktop" /></Field>
        {(el.bgImageDesktop || el.bgImageTablet || el.bgImageMobile) && (
          <Field label={`Overlay opacity (${Math.round((el.bgOverlay ?? 0.3) * 100)}%)`}>
            <input type="range" min={0} max={1} step={0.05} value={el.bgOverlay ?? 0.3}
              onChange={(e) => update({ bgOverlay: +e.target.value })}
              className="w-full accent-blue-500" />
          </Field>
        )}
        <p className="text-[10px] text-gray-400 leading-relaxed">
          Switch the device preview (Desktop/Tablet/Mobile) above the canvas to see each image. Export uses a real &lt;picture&gt; tag with media queries.
        </p>
      </Section>
      <Section title="Height">
        <Field label="Height mode">
          <Sel value={el.heightMode || 'auto'} onChange={(v) => update({ heightMode: v })}
            options={[
              {value:'auto',label:'Auto (fits content)'},
              {value:'fixed',label:'Fixed (px)'},
              {value:'viewport',label:'Viewport (% of screen)'},
            ]} />
        </Field>
        {el.heightMode === 'fixed' && (
          <Field label="Min height (px)"><Inp type="number" value={el.minHeight} onChange={(v) => update({ minHeight: +v })} min={100} max={1000} /></Field>
        )}
        {el.heightMode === 'viewport' && (
          <Field label={`Viewport height (${el.viewportHeight || 60}vh)`}>
            <input type="range" min={20} max={100} step={5} value={el.viewportHeight || 60}
              onChange={(e) => update({ viewportHeight: +e.target.value })}
              className="w-full accent-blue-500" />
          </Field>
        )}
        
      <Field label="Vertical Padding">
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: "desktop", label: "Desktop" },
              { key: "tablet", label: "Tablet" },
              { key: "mobile", label: "Mobile" },
            ].map((device) => (
              <div key={device.key}>
                <label className="block text-[10px] text-gray-500 mb-1">
                  {device.label}
                </label>

                <Sel
                  value={verticalPadding[device.key]}
                  onChange={(v) =>
                    update({
                      verticalPadding: {
                        ...verticalPadding,
                        [device.key]: Number(v),
                      },
                    })
                  }
                  options={[0,2,4,6,8,10,12].map((n) => ({
                    value: n,
                    label: `(${n * 4}px)`,
                  }))}
                />
              </div>
            ))}
          </div>
        </Field>

        <Field label="Horizontal Padding">
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: "desktop", label: "Desktop" },
              { key: "tablet", label: "Tablet" },
              { key: "mobile", label: "Mobile" },
            ].map((device) => (
              <div key={device.key}>
                <label className="block text-[10px] text-gray-500 mb-1">
                  {device.label}
                </label>

                <Sel
                  value={horizontalPadding[device.key]}
                  onChange={(v) =>
                    update({
                      horizontalPadding: {
                        ...horizontalPadding,
                        [device.key]: Number(v),
                      },
                    })
                  }
                  options={[0,2,4,6,8,10,12].map((n) => ({
                    value: n,
                    label: `(${n * 4}px)`,
                  }))}
                />
              </div>
            ))}
          </div>
        </Field>

      </Section>
      <Section title="Layout">
        <Field label="Alignment">
          <Sel value={el.align || 'center'} onChange={(v) => update({ align: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
      </Section>
    </>
  );
}

const normalizeFormFields = (fields) => {
  if (Array.isArray(fields)) {
    return fields.map((field, index) => {
      if (typeof field === 'string') {
        return { label: field, type: 'input', placeholder: '', inputType: 'text', validationRegex: '', icon: 'none' };
      }
      return {
        label: field?.label || `Field ${index + 1}`,
        type: field?.type || 'input',
        placeholder: field?.placeholder || '',
        options: field?.options || '',
        required: Boolean(field?.required),
        inputType: field?.inputType || 'text',
        validationType: field?.validationType || 'none',
        validationRegex: field?.validationRegex || '',
        validationMessage: field?.validationMessage || '',
        icon: field?.icon || 'none',
      };
    });
  }

  return (fields || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean)
    .map((label) => ({ label, type: 'input', placeholder: '', required: false, inputType: 'text', validationRegex: '', icon: 'none' }));
};

function FormGroupProps({ el, update }) {
  const fields = normalizeFormFields(el.fields);

  const updateField = (index, patch) => {
    update({
      fields: fields.map((field, fieldIndex) => (fieldIndex === index ? { ...field, ...patch } : field)),
    });
  };

  const addField = () => {
    update({ fields: [...fields, { label: `Field ${fields.length + 1}`, type: 'input', placeholder: '', required: false, inputType: 'text', validationType: 'none', validationRegex: '', validationMessage: '', icon: 'none' }] });
  };

  const removeField = (index) => {
    update({ fields: fields.filter((_, fieldIndex) => fieldIndex !== index) });
  };

  return (
    <Section title="Content">
      <Field label="Title"><Inp value={el.title} onChange={(v) => update({ title: v })} /></Field>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">Fields</span>
          <button type="button" onClick={addField} className="text-[11px] font-medium text-blue-600">+ Add field</button>
        </div>
        {fields.map((field, index) => (
          <div key={index} className="rounded-md border border-gray-100 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-gray-500">Field {index + 1}</span>
              <button type="button" onClick={() => removeField(index)} className="text-[10px] text-red-500">Remove</button>
            </div>
            <Field label="Label"><Inp value={field.label} onChange={(v) => updateField(index, { label: v })} /></Field>
            <Field label="Type">
              <Sel value={field.type || 'input'} onChange={(v) => updateField(index, { type: v })}
                options={[
                  { value: 'input', label: 'Input' },
                  { value: 'textarea', label: 'Textarea' },
                  { value: 'dropdown', label: 'Dropdown' },
                  { value: 'checkbox', label: 'Checkbox' },
                ]} />
            </Field>
            {field.type === 'input' && (
              <>
                <Field label="Input type">
                  <Sel value={field.inputType || 'text'} onChange={(v) => updateField(index, { inputType: v })}
                    options={[
                      { value: 'text', label: 'Text' },
                      { value: 'email', label: 'Email' },
                      { value: 'password', label: 'Password' },
                      { value: 'number', label: 'Number' },
                    ]} />
                </Field>
                <Field label="Validation">
                    <Sel
                        value={field.validationType || "none"}
                        onChange={(v) => {
                          const validationRules = {
                            name: {
                              regex: "^[A-Za-z ]+$",
                              message: "Name should contain only alphabets."
                            },
                            email: {
                              regex: "^[\\w-.]+@([\\w-]+\\.)+[\\w-]{2,4}$",
                              message: "Please enter a valid email address."
                            },
                            password: {
                              regex: "^(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&]).{8,}$",
                              message:
                                "Password must contain at least 8 characters, one uppercase letter, one number and one special character."
                            },
                            number: {
                              regex: "^[0-9]+$",
                              message: "Only numbers are allowed."
                            }
                          };

                          const { regex = "", message = "" } = validationRules[v] || {};

                          updateField(index, {
                            validationType: v,
                            validationRegex: regex,
                            validationMessage: message
                          });
                        }}
                        options={[
                            { value: "none", label: "None" },
                            { value: "name", label: "Name" },
                            { value: "email", label: "Email" },
                            { value: "password", label: "Password" },
                            { value: "number", label: "Number" },
                        ]}
                    />
                </Field>
                {field.validationRegex && (
                  <div className="text-[10px] text-gray-500">
                    Regex
                    <br />
                    <code>{field.validationRegex}</code>
                  </div>
                )}
                {field.validationMessage && (
                  <div className="text-[11px] text-red-500">
                    {field.validationMessage}
                  </div>
                )}
                <Field label="Icon">
                  <Sel value={field.icon || 'none'} onChange={(v) => updateField(index, { icon: v })}
                    options={[
                      { value: 'none', label: 'None' },
                      { value: 'user', label: 'User' },
                      { value: 'mail', label: 'Mail' },
                      { value: 'lock', label: 'Lock' },
                      { value: 'number', label: 'Number' },
                    ]} />
                </Field>
              </>
            )}
            <Field label="Required">
              <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(field.required)}
                  onChange={(e) =>
                    updateField(index, { required: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-blue-600"
                />
              </label>
            </Field>
            {(field.type === 'input' || field.type === 'textarea') && (
              <Field label="Placeholder"><Inp value={field.placeholder || ''} onChange={(v) => updateField(index, { placeholder: v })} /></Field>
            )}
            {field.type === 'dropdown' && (
              <Field label="Options (comma separated)"><Inp value={field.options || ''} onChange={(v) => updateField(index, { options: v })} /></Field>
            )}
          </div>
        ))}
      </div>
      <Field label="Submit label"><Inp value={el.buttonLabel} onChange={(v) => update({ buttonLabel: v })} /></Field>
      <ResponsiveFontSizeControl value={el.titleFontSize} onChange={(v) => update({ titleFontSize: v })} label="Form title font size" min={10} max={24} />
      <ResponsiveFontWeightControl value={el.titleFontWeight} onChange={(v) => update({ titleFontWeight: v })} label="Form title font weight"  />
      <ResponsiveLineHeightControl value={el.titleLineHeight} onChange={(v) => update({ titleLineHeight: v })} label="Form title line height" min={0.8} max={2.5} />
      <ResponsiveFontSizeControl value={el.labelFontSize} onChange={(v) => update({ labelFontSize: v })} label="Form label font size" min={10} max={24} />
      <ResponsiveFontWeightControl value={el.labelFontWeight} onChange={(v) => update({ labelFontWeight: v })} label="Form label font weight" />
      <ResponsiveLineHeightControl value={el.labelLineHeight} onChange={(v) => update({ labelLineHeight: v })} label="Form label line height" min={0.8} max={2.5} />
      <ResponsiveFontSizeControl value={el.checkboxFontSize} onChange={(v) => update({ checkboxFontSize: v })} label="Checkbox label font size" min={10} max={24} />
      <ResponsiveFontWeightControl value={el.checkboxFontWeight} onChange={(v) => update({ checkboxFontWeight: v })} label="Checkbox label font weight" />
      <ResponsiveLineHeightControl value={el.checkboxLineHeight} onChange={(v) => update({ checkboxLineHeight: v })} label="Checkbox label line height" min={0.8} max={2.5} />
      <ResponsiveFontSizeControl value={el.buttonFontSize} onChange={(v) => update({ buttonFontSize: v })} label="Button font size" min={10} max={24} />
      <ResponsiveFontWeightControl value={el.buttonFontWeight} onChange={(v) => update({ buttonFontWeight: v })} label="Button font weight" />
      <ResponsiveLineHeightControl value={el.buttonLineHeight} onChange={(v) => update({ buttonLineHeight: v })} label="Button line height" min={0.8} max={2.5} />
    </Section>
  );
}

/* Row props */
function RowProps({ row }) {
  const { updateRow, setRowCols, updateColFlex } = useBuilderStore();
  const verticalPadding = row.verticalPadding || {
    desktop: 4,
    tablet: 4,
    mobile: 4,
  };
  const horizontalPadding = row.horizontalPadding || {
    desktop: 4,
    tablet: 4,
    mobile: 4,
  };

  return (
    <>
      <Section title="Layout">
        <Field label="Columns">
          <Sel value={row.cols.length} onChange={(v) => setRowCols(row.id, +v)}
            options={[1,2,3,4,5,6].map((n) => ({ value: n, label: `${n} column${n > 1 ? 's' : ''}` }))} />
        </Field>
          <Field label="Column Gap">
            <div className="grid grid-cols-3 gap-2">

              {[
                { key: "desktop", label: "Desktop" },
                { key: "tablet", label: "Tablet" },
                { key: "mobile", label: "Mobile" },
              ].map((device) => (

                <div key={device.key}>
                  <label className="block text-[10px] text-gray-500 mb-1">
                    {device.label}
                  </label>

                  <Sel
                    value={row.gap?.[device.key] ?? 4}
                    onChange={(v) =>
                      updateRow(row.id, {
                        gap: {
                          ...row.gap,
                          [device.key]: Number(v),
                        },
                      })
                    }
                    options={[0,2,3,4,6,8].map((n) => ({
                      value: n,
                      label: `(${n * 4}px)`,
                    }))}
                  />
                </div>

              ))}

            </div>
          </Field>
        <Field label="Vertical Padding">
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: "desktop", label: "Desktop" },
                { key: "tablet", label: "Tablet" },
                { key: "mobile", label: "Mobile" },
              ].map((device) => (
                <div key={device.key}>
                  <label className="block text-[10px] text-gray-500 mb-1">
                    {device.label}
                  </label>

                  <Sel
                    value={verticalPadding[device.key]}
                    onChange={(v) =>
                      updateRow(row.id, {
                        verticalPadding: {
                          ...verticalPadding,
                          [device.key]: Number(v),
                        },
                      })
                    }
                    options={[0,2,4,6,8,10,12].map((n) => ({
                      value: n,
                      label: `(${n * 4}px)`,
                    }))}
                  />
                </div>
              ))}
            </div>
          </Field>
          <Field label="Horizontal Padding">
            <div className="grid grid-cols-3 gap-2">

              {[
                { key: "desktop", label: "Desktop" },
                { key: "tablet", label: "Tablet" },
                { key: "mobile", label: "Mobile" },
              ].map((device) => (

                <div key={device.key}>

                  <label className="block text-[10px] text-gray-500 mb-1">
                    {device.label}
                  </label>

                  <Sel
                    value={horizontalPadding[device.key]}
                    onChange={(v) =>
                      updateRow(row.id, {
                        horizontalPadding: {
                          ...horizontalPadding,
                          [device.key]: Number(v),
                        },
                      })
                    }
                    options={[0,2,4,6,8,10,12].map((n) => ({
                      value: n,
                      label: `(${n * 4}px)`,
                    }))}
                  />

                </div>

              ))}

            </div>
          </Field>
        <Toggle checked={row.stackOnMobile} onChange={(v) => updateRow(row.id, { stackOnMobile: v })} label="Stack columns on mobile" />
      </Section>
      <Section title="Column widths (flex ratio)">
        {row.cols.map((col, i) => (
          <Field key={col.id} label={`Column ${i + 1}`}>
            <Sel value={col.flex || 1} onChange={(v) => updateColFlex(row.id, col.id, +v)}
              options={[{value:1,label:'1 — equal'},{value:2,label:'2 — double'},{value:3,label:'3 — triple'},{value:4,label:'4 — quad'}]} />
          </Field>
        ))}
        <p className="text-[10px] text-gray-400">e.g. Col1=1, Col2=2 → 33% / 66%</p>
      </Section>
    </>
  );
}

/* Responsive visibility */
function ResponsiveSection({ el, update }) {
  return (
    <Section title="Responsive visibility">
      <p className="text-[10px] text-gray-400 -mt-1 mb-1">Switch device preview above to test</p>
      {['mobile','tablet','desktop'].map((bp) => (
        <Toggle
          key={bp}
          label={`Hide on ${bp}`}
          checked={!!(el.hideOn?.[bp])}
          onChange={(v) => update({ hideOn: { ...(el.hideOn || {}), [bp]: v } })}
        />
      ))}
    </Section>
  );
}

function ModalProps({ el, update }) {
  return (
    <>
      <Section title="Modal">
        <Field label="Modal Button Type">
          <Sel value={el.modalButtonType || 'button'} onChange={(v) => update({ modalButtonType: v })}
            options={[{value:'button',label:'Button'},{value:'link',label:'Link'}]} />
        </Field>
        <Field label="Modal Button Text"><Inp value={el.modalButtonLabel} onChange={(v) => update({ modalButtonLabel: v })} /></Field>
        <ResponsiveFontSizeControl value={el.modalButtonFontSize} onChange={(v) => update({ modalButtonFontSize: v })} label="Button font size" min={10} max={32} />
        <ResponsiveFontWeightControl value={el.modalButtonFontWeight} onChange={(v) => update({ modalButtonFontWeight: v })} label="Button font weight" />
        <ResponsiveLineHeightControl value={el.modalButtonLineHeight} onChange={(v) => update({ modalButtonLineHeight: v })} label="Button line height" />
        {el.modalButtonType === 'button' && (
          <>
            <Field label="Modal Button Background Color"><ColorPicker value={el.modalButtonBg} onChange={(v) => update({ modalButtonBg: v })} /></Field>
            <Field label="Modal Button Text Color"><ColorPicker value={el.modalButtonColor} onChange={(v) => update({ modalButtonColor: v })} /></Field>
          </>
        )}
        {el.modalButtonType === 'link' && (
          <Field label="Modal Button Text Color"><ColorPicker value={el.modalButtonColor} onChange={(v) => update({ modalButtonColor: v })} /></Field>
        )}
      </Section>
      <Section title="Modal Content">
        <Field label="Modal Content Title"><Inp value={el.modalContentTitle} onChange={(v) => update({ modalContentTitle: v })} /></Field>
        <ResponsiveFontSizeControl value={el.modalTitleFontSize} onChange={(v) => update({ modalTitleFontSize: v })} label="Title font size" min={10} max={36} />
        <ResponsiveFontWeightControl value={el.modalTitleFontWeight} onChange={(v) => update({ modalTitleFontWeight: v })} label="Title font weight" />
        <ResponsiveLineHeightControl value={el.modalTitleLineHeight} onChange={(v) => update({ modalTitleLineHeight: v })} label="Title line height" min={0.8} max={2.5} />
        <Field label="Modal Content Background"><ColorPicker value={el.modalContentBg} onChange={(v) => update({ modalContentBg: v })} /></Field>
        <Field label="Modal Content Width">
          <Sel value={el.modalContentWidth || '500px'} onChange={(v) => update({ modalContentWidth: v })}
            options={[
              {value:'400px',label:'Small (400px)'},
              {value:'500px',label:'Medium (500px)'},
              {value:'600px',label:'Large (600px)'},
              {value:'700px',label:'Extra Large (700px)'},
              {value:'90%',label:'Full Width (90%)'},
            ]} />
        </Field>
      </Section>
    </>
  );
}

function PopoverProps({ el, update }) {
  return (
    <>
      <Section title="Popover Trigger">
        <Field label="Trigger Type">
          <Sel
            value={el.popoverButtonType || 'button'}
            onChange={(v) => update({ popoverButtonType: v })}
            options={[
              { value: 'button', label: 'Button' },
              { value: 'link', label: 'Link' },
            ]}
          />
        </Field>
        <Field label="Trigger Text">
          <Inp
            value={el.popoverButtonLabel}
            onChange={(v) => update({ popoverButtonLabel: v })}
          />
        </Field>
        <ResponsiveFontSizeControl value={el.popoverButtonFontSize} onChange={(v) => update({ popoverButtonFontSize: v })} label="Button font size" min={10} max={32} />
        <ResponsiveFontWeightControl value={el.popoverButtonFontWeight} onChange={(v) => update({ popoverButtonFontWeight: v })} label="Button font weight" />
        <ResponsiveLineHeightControl value={el.popoverButtonLineHeight} onChange={(v) => update({ popoverButtonLineHeight: v })} label="Button line height" />
        {el.popoverButtonType === 'button' && (
          <>
            <Field label="Popover Button Background">
              <ColorPicker
                value={el.popoverButtonBg}
                onChange={(v) => update({ popoverButtonBg: v })}
              />
            </Field>
            <Field label="Popover Button Color">
              <ColorPicker
                value={el.popoverButtonColor}
                onChange={(v) => update({ popoverButtonColor: v })}
              />
            </Field>
          </>
        )}
        {el.popoverButtonType === 'link' && (
          <Field label="Popover Link Color">
            <ColorPicker
              value={el.popoverButtonColor}
              onChange={(v) => update({ popoverButtonColor: v })}
            />
          </Field>
        )}
      </Section>
      <Section title="Popover Content">
        <Field label="Popover Content Text">
          <Textarea
            value={el.popoverContentText}
            onChange={(v) => update({ popoverContentText: v })}
          />
        </Field>
        <ResponsiveFontSizeControl value={el.popoverTitleFontSize} onChange={(v) => update({ popoverTitleFontSize: v })} label="Title font size" min={10} max={36} />
        <ResponsiveFontWeightControl value={el.popoverTitleFontWeight} onChange={(v) => update({ popoverTitleFontWeight: v })} label="Title font weight" />
        <ResponsiveLineHeightControl value={el.popoverTitleLineHeight} onChange={(v) => update({ popoverTitleLineHeight: v })} label="Title line height" min={0.8} max={2.5} />
        <ResponsiveFontSizeControl value={el.popoverTextFontSize} onChange={(v) => update({ popoverTextFontSize: v })} label="Body font size" min={10} max={24} />
        <ResponsiveFontWeightControl value={el.popoverTextFontWeight} onChange={(v) => update({ popoverTextFontWeight: v })} label="Body font weight" />
        <ResponsiveLineHeightControl value={el.popoverTextLineHeight} onChange={(v) => update({ popoverTextLineHeight: v })} label="Body line height" min={0.8} max={2.5} />
        <Field label="Popover Content Background">
          <ColorPicker
            value={el.popoverContentBg}
            onChange={(v) => update({ popoverContentBg: v })}
          />
        </Field>
        <Field label="Popover Content Color">
          <ColorPicker
            value={el.popoverContentColor}
            onChange={(v) => update({ popoverContentColor: v })}
          />
        </Field>
        <Field label="Popover Content Width">
          <Sel
            value={el.popoverContentWidth}
            onChange={(v) => update({ popoverContentWidth: v })}
            options={[
              { value: '180px', label: 'Small' },
              { value: '220px', label: 'Medium' },
              { value: '280px', label: 'Large' },
              { value: '320px', label: 'Extra Large' },
            ]}
          />
        </Field>
        <Field label="Popover Content Position">
          <Sel
            value={el.popoverContentPosition}
            onChange={(v) => update({ popoverContentPosition: v })}
            options={[
              { value: 'top', label: 'Top' },
              { value: 'bottom', label: 'Bottom' },
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
          />
        </Field>
      </Section>
    </>
  );
}

function CheckboxProps({ el, update }) {
  return (
    <>
      <Section title="Content">

        <Field label="Label">
          <Inp
            value={el.label}
            onChange={(v) => update({ label: v })}
          />
        </Field>

      </Section>

      <Section title="State">

        <Toggle
          checked={el.checked}
          onChange={(v) => update({ checked: v })}
          label="Checked"
        />

      </Section>

      <Section title="Style">

        <Field label="Accent color">
          <ColorPicker
            value={el.color}
            onChange={(v) => update({ color: v })}
          />
        </Field>

        <Field label="Text color">
          <ColorPicker
            value={el.textColor || 'var(--theme-text)'}
            onChange={(v) => update({ textColor: v })}
          />
        </Field>

        <ResponsiveFontSizeControl
          value={el.fontSize}
          onChange={(v) => update({ fontSize: v })}
          label="Font size"
          min={10} 
          max={24}
        />

        <ResponsiveFontWeightControl
          value={el.fontWeight}
          onChange={(v) => update({ fontWeight: v })}
          label="Font weight"
        />

        <ResponsiveLineHeightControl
          value={el.lineHeight}
          onChange={(v) => update({ lineHeight: v })}
          label="Line height"
          min={0.8}
          max={2.5}
        />

        <Field label="Alignment">
          <Sel
            value={el.align}
            onChange={(v) =>
              update({ align: v })
            }
            options={[
              { value: "left", label: "Left" },
              { value: "center", label: "Center" },
              { value: "right", label: "Right" },
            ]}
          />
        </Field>

      </Section>
    </>
  );
}

function AlertProps({ el, update }) {
    return (
        <>
            <Section title="Content">

                <Field label="Title">
                    <Inp
                        value={el.title}
                        onChange={(v)=>update({title:v})}
                    />
                </Field>

                <Field label="Message">
                    <Textarea
                        value={el.message}
                        onChange={(v)=>update({message:v})}
                    />
                </Field>

            </Section>

            <Section title="Style">

                <Field label="Variant">
                    <Sel
                        value={el.variant}
                        onChange={(v)=>update({variant:v})}
                        options={[
                            {value:"info",label:"Info"},
                            {value:"success",label:"Success"},
                            {value:"warning",label:"Warning"},
                            {value:"error",label:"Error"},
                        ]}
                    />
                </Field>

                <Toggle
                    label="Closable"
                    checked={el.closable}
                    onChange={(v)=>update({closable:v})}
                />

                <ResponsiveFontSizeControl value={el.titleFontSize} onChange={(v) => update({ titleFontSize: v })} label="Title font size" min={10} max={36} />
                <ResponsiveFontWeightControl value={el.titleFontWeight} onChange={(v) => update({ titleFontWeight: v })} label="Title font weight" />
                <ResponsiveLineHeightControl value={el.titleLineHeight} onChange={(v) => update({ titleLineHeight: v })} label="Title line height" />
                <ResponsiveFontSizeControl value={el.messageFontSize} onChange={(v) => update({ messageFontSize: v })} label="Message font size" min={10} max={36} />
                <ResponsiveFontWeightControl value={el.messageFontWeight} onChange={(v) => update({ messageFontWeight: v })} label="Message font weight" />
                <ResponsiveLineHeightControl value={el.messageLineHeight} onChange={(v) => update({ messageLineHeight: v })} label="Message line height" />

            </Section>
        </>
    );
}

function LoaderProps({ el, update }) {
  return (
    <>
      <Section title="Loader">

        <Field label="Loader Type">
          <Sel
            value={el.loaderType || "spinner"}
            onChange={(v) => update({ loaderType: v })}
            options={[
              { value: "spinner", label: "Spinner" },
              { value: "dots", label: "Dots" },
              { value: "pulse", label: "Pulse" },
              { value: "bars", label: "Bars" },
            ]}
          />
        </Field>

        <Field label="Size">
          <Sel
            value={el.size || "md"}
            onChange={(v) => update({ size: v })}
            options={[
              { value: "sm", label: "Small" },
              { value: "md", label: "Medium" },
              { value: "lg", label: "Large" },
            ]}
          />
        </Field>

        <Field label="Color">
          <ColorPicker
            value={el.color || "#3b82f6"}
            onChange={(v) => update({ color: v })}
          />
        </Field>

        <Field label="Speed">
          <Inp
            type="number"
            min={0.2}
            max={5}
            value={el.speed ?? 1}
            onChange={(v) => update({ speed: Number(v) })}
          />
        </Field>

        <Field label="Label">
          <Inp
            value={el.label || ""}
            onChange={(v) => update({ label: v })}
            placeholder="Loading..."
          />
        </Field>

        <Toggle
          label="Show Label"
          checked={!!el.showLabel}
          onChange={(v) => update({ showLabel: v })}
        />

      </Section>
    </>
  );
}

function ToggleProps({ el, update }) {
  return (
    <>
      <Section title="Toggle">
        <Field label="Label">
          <Inp
            value={el.label}
            onChange={(v) => update({ label: v })}
          />
        </Field>

        <Field label="Default state">
          <Sel
            value={el.checked ? "on" : "off"}
            onChange={(v) => update({ checked: v === "on" })}
            options={[
              { value: "off", label: "Off" },
              { value: "on", label: "On" },
            ]}
          />
        </Field>

        <Field label="Toggle color">
          <ColorPicker
            value={el.color}
            onChange={(v) => update({ color: v })}
          />
        </Field>

        <Field label="Label color">
          <ColorPicker
            value={el.labelColor || "#000000"}
            onChange={(v) => update({ labelColor: v })}
          />
        </Field>

        <ResponsiveFontSizeControl
          value={el.fontSize}
          onChange={(v) => update({ fontSize: v })}
          label="Font size"
          min={10} 
          max={24}
        />

        <ResponsiveFontWeightControl
          value={el.fontWeight}
          onChange={(v) => update({ fontWeight: v })}
          label="Font weight"
        />

        <ResponsiveLineHeightControl
          value={el.lineHeight}
          onChange={(v) => update({ lineHeight: v })}
          label="Line height"
          min={0.8}
          max={2.5}
        />

        <Field label="Alignment">
          <Sel
            value={el.align}
            onChange={(v) => update({ align: v })}
            options={[
              { value: "left", label: "Left" },
              { value: "center", label: "Center" },
              { value: "right", label: "Right" },
            ]}
          />
        </Field>
      </Section>
    </>
  );
}

function FooterProps({ el, update }) {
  return (
    <>
      <Section title="Brand & Logo">
        <Field label="Brand name"><Inp value={el.brand} onChange={(v) => update({ brand: v })} /></Field>
        <Field label="Logo image"><ImageUploadField value={el.logoUrl} onChange={(v) => update({ logoUrl: v })} placeholder="https://logo.png" /></Field>
        <Field label="Description"><Textarea value={el.description} onChange={(v) => update({ description: v })} rows={2} /></Field>
      </Section>
      <Section title="Navigation">
        <Field label="Navigation groups">
          <Textarea value={el.linkGroups} onChange={(v) => update({ linkGroups: v })} rows={5} />
          <p className="text-[10px] text-gray-400 leading-relaxed">
            One column per line: Title|Label=/path, Label. Omit the URL to create a matching local path.
          </p>
        </Field>
        <Field label="Compact links (comma separated)"><Inp value={el.links} onChange={(v) => update({ links: v })} placeholder="Privacy Policy, Terms, Contact" /></Field>
        <Field label="Social links">
          <Textarea value={el.socialLinks} onChange={(v) => update({ socialLinks: v })} rows={3} />
          <p className="text-[10px] text-gray-400 leading-relaxed">One per line: Network|https://example.com</p>
        </Field>
      </Section>
      <Section title="Contact & Copyright">
        <Field label="Contact email"><Inp value={el.contactEmail} onChange={(v) => update({ contactEmail: v })} placeholder="hello@example.com" /></Field>
        <Field label="Contact phone"><Inp value={el.contactPhone} onChange={(v) => update({ contactPhone: v })} placeholder="+1 555 0100" /></Field>
        <Field label="Address"><Inp value={el.address} onChange={(v) => update({ address: v })} /></Field>
        <Field label="Copyright text"><Inp value={el.copyright} onChange={(v) => update({ copyright: v })} /></Field>
      </Section>
      <Section title="Style">
        <Field label="Layout">
          <Sel value={el.layout || 'simple'} onChange={(v) => update({ layout: v })}
            options={[{ value: 'columns', label: 'Link columns' }, { value: 'centered', label: 'Centered' }, { value: 'simple', label: 'Compact' }]} />
        </Field>
        <Field label="Link columns">
          <Sel value={String(el.linkColumns || 3)} onChange={(v) => update({ linkColumns: Number(v) })}
            options={[1, 2, 3, 4].map((value) => ({ value: String(value), label: String(value) }))} />
        </Field>
        <Field label="Vertical spacing">
          <Sel value={el.padding || 'sm'} onChange={(v) => update({ padding: v })}
            options={[{ value: 'sm', label: 'Compact' }, { value: 'md', label: 'Comfortable' }, { value: 'lg', label: 'Spacious' }]} />
        </Field>
        <Toggle checked={Boolean(el.showDivider)} onChange={(v) => update({ showDivider: v })} label="Top divider" />
        <Field label="Background"><ColorPicker value={el.bg} onChange={(v) => update({ bg: v })} /></Field>
        <Field label="Text color"><ColorPicker value={el.color} onChange={(v) => update({ color: v })} /></Field>
        <Field label="Text align">
          <Sel value={el.textAlign || 'center'} onChange={(v) => update({ textAlign: v })}
            options={[{value:'left',label:'Left'},{value:'center',label:'Center'},{value:'right',label:'Right'}]} />
        </Field>
        <ResponsiveFontSizeControl value={el.fontSize} onChange={(v) => update({ fontSize: v })} label="Text font size" min={10} max={24} />
        <ResponsiveFontWeightControl value={el.fontWeight} onChange={(v) => update({ fontWeight: v })} label="Text font weight" />
        <ResponsiveLineHeightControl value={el.lineHeight} onChange={(v) => update({ lineHeight: v })} label="Text line height" min={0.8} max={2.5} />
        <Toggle checked={el.shadow} onChange={(v) => update({ shadow: v })} label="Drop shadow" />
      </Section>
    </>
  );
}

function ComponentPropsConfig({ componentProps, suggestions, onChange }) {
  const savedProps = componentProps && typeof componentProps === 'object' && !Array.isArray(componentProps)
    ? componentProps
    : {};
  const [structuredDrafts, setStructuredDrafts] = useState({});
  const [structuredErrors, setStructuredErrors] = useState({});
  const humanize = (value) => String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_.]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const configuredProps = Object.fromEntries(suggestions.map(({ name, value }) => [
    name,
    Object.hasOwn(savedProps, name) ? savedProps[name] : value ?? '',
  ]));
  const configuredPropsJson = JSON.stringify(configuredProps);
  const savedPropsJson = JSON.stringify(savedProps);
  useEffect(() => {
    if (savedPropsJson !== configuredPropsJson) {
      onChange(JSON.parse(configuredPropsJson));
    }
  }, [configuredPropsJson, onChange, savedPropsJson]);
  const updateProp = (name, value) => onChange({ ...configuredProps, [name]: value });

  const applyStructuredProp = (name) => {
    try {
      const parsed = JSON.parse(structuredDrafts[name] ?? JSON.stringify(savedProps[name]));
      updateProp(name, parsed);
      setStructuredErrors((current) => ({ ...current, [name]: '' }));
      setStructuredDrafts((current) => {
        const next = { ...current };
        delete next[name];
        return next;
      });
    } catch (parseError) {
      setStructuredErrors((current) => ({
        ...current,
        [name]: parseError.message || 'Enter valid JSON.',
      }));
    }
  };

  return (
    <Section title="Component props and data">
      <p className="text-[10px] leading-relaxed text-gray-400">
        Set values for props detected in this component&apos;s JSX. The available controls come from the component code.
      </p>
      {suggestions.map(({ name, type }) => {
        const value = configuredProps[name];
        const isImage = type === 'image';
        const isBoolean = typeof value === 'boolean';
        const isNumber = typeof value === 'number';
        const isStructured = value !== null && typeof value === 'object';
        const isLongText = typeof value === 'string' && value.length > 70;

        return (
          <div key={name} className="rounded-lg border border-gray-200 p-2.5">
            <div className="mb-2">
              <p className="text-[11px] font-semibold text-gray-700">{humanize(name)}</p>
            </div>
            {isImage ? (
              <Field label="Image source">
                <ImageUploadField
                  value={typeof value === 'string' ? value : ''}
                  onChange={(nextValue) => updateProp(name, nextValue)}
                  placeholder="https://image.jpg"
                />
              </Field>
            ) : isBoolean ? (
              <label className="flex items-center justify-between text-xs text-gray-600">
                <span>{value ? 'On' : 'Off'}</span>
                <input
                  type="checkbox"
                  aria-label={humanize(name)}
                  checked={value}
                  onChange={(event) => updateProp(name, event.target.checked)}
                  className="h-4 w-4 accent-blue-600"
                />
              </label>
            ) : isStructured ? (
              <>
                <Field label="Structured value (JSON)">
                  <textarea
                    aria-label={`${humanize(name)} JSON`}
                    value={structuredDrafts[name] ?? JSON.stringify(value, null, 2)}
                    onChange={(event) => setStructuredDrafts((current) => ({
                      ...current,
                      [name]: event.target.value,
                    }))}
                    rows={4}
                    spellCheck={false}
                    className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-2 font-mono text-[10px] leading-4 focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </Field>
                {structuredErrors[name] && (
                  <p role="alert" className="mt-1 text-[10px] text-red-600">{structuredErrors[name]}</p>
                )}
                <button
                  type="button"
                  onClick={() => applyStructuredProp(name)}
                  className="mt-2 w-full rounded-md border border-blue-200 bg-blue-50 px-2 py-1.5 text-[10px] font-medium text-blue-700 hover:bg-blue-100"
                >
                  Apply {humanize(name)}
                </button>
              </>
            ) : isLongText ? (
              <textarea
                aria-label={humanize(name)}
                value={value}
                onChange={(event) => updateProp(name, event.target.value)}
                rows={3}
                className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
            ) : (
              <Inp
                ariaLabel={humanize(name)}
                type={isNumber ? 'number' : 'text'}
                value={value ?? ''}
                onChange={(nextValue) => updateProp(
                  name,
                  isNumber ? (nextValue === '' ? 0 : Number(nextValue)) : nextValue,
                )}
              />
            )}
          </div>
        );
      })}
      {suggestions.length === 0 && (
        <p className="text-[10px] text-gray-400">
          No configurable props were detected in this JSX. Add props in the component source to make them configurable here.
        </p>
      )}
      <p className="text-[10px] leading-relaxed text-gray-400">
        Editing a value updates the component preview. To change which props are available, edit the JSX source.
      </p>
    </Section>
  );
}

function GeneratedJsxProps({ el, update }) {
  const inspection = useMemo(
    () => inspectGeneratedJsx(el.jsx || '', el.componentName || ''),
    [el.jsx, el.componentName],
  );
  const layoutControls = useMemo(() => {
    const uniqueLayouts = new Map();
    inspection.lists.forEach((list) => {
      list.layouts.forEach((layout) => {
        const key = `${layout.start}:${layout.end}:${layout.token || layout.property}`;
        if (!uniqueLayouts.has(key)) uniqueLayouts.set(key, layout);
      });
    });
    return [...uniqueLayouts.values()];
  }, [inspection]);
  const updateSource = (jsx) => update({ jsx });
  const humanize = (value) => String(value)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_.]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
  const formatFieldValue = (value) => value == null ? '' : String(value);
  const isImageField = (key) => {
    const normalizedKey = String(key).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();
    return /(?:^|[._-])(?:image|img|photo|picture|avatar|thumbnail|logo|cover|src)(?:[._-]?(?:url|source))?$/i.test(`_${normalizedKey}`);
  };

  return (
    <>
      {inspection.contentFields.length > 0 && (
        <Section title="JSX content">
          <p className="text-[10px] leading-relaxed text-gray-400">
            Edit the authorable text values from the generated JSX Content block.
          </p>
          {inspection.contentFields.map((field) => {
            const value = formatFieldValue(field.value);
            const isLongText = value.length > 60;
            return (
              <Field key={`${field.key}-${field.start}-${field.end}`} label={humanize(field.key)}>
                {isLongText ? (
                  <textarea
                    value={value}
                    onChange={(event) => updateSource(
                      field.kind === 'jsxText'
                        ? replaceJsxTextRange(el.jsx, field.start, field.end, event.target.value)
                        : replaceJsxRange(el.jsx, field.start, field.end, event.target.value),
                    )}
                    rows={3}
                    className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                ) : (
                  <Inp
                    value={value}
                    onChange={(nextValue) => updateSource(
                      field.kind === 'jsxText'
                        ? replaceJsxTextRange(el.jsx, field.start, field.end, nextValue)
                        : replaceJsxRange(el.jsx, field.start, field.end, nextValue),
                    )}
                  />
                )}
              </Field>
            );
          })}
        </Section>
      )}
      {inspection.assetFields.length > 0 && (
        <Section title="JSX assets">
          <p className="text-[10px] leading-relaxed text-gray-400">
            Replace inline image/logo/media assets from the generated JSX Assets block.
          </p>
          {inspection.assetFields.map((field) => (
            <Field key={field.key} label={humanize(field.key)}>
              <ImageUploadField
                value={formatFieldValue(field.value)}
                onChange={(value) => updateSource(
                  replaceJsxRange(el.jsx, field.start, field.end, value),
                )}
              />
            </Field>
          ))}
        </Section>
      )}
      {inspection.images.length > 0 && (
        <Section title="Images">
          {inspection.images.map((image, index) => (
            <Field key={`${image.start}-${index}`} label={`Image ${index + 1}`}>
              <ImageUploadField
                value={image.value}
                onChange={(value) => updateSource(replaceJsxRange(el.jsx, image.start, image.end, value))}
              />
            </Field>
          ))}
        </Section>
      )}
      {layoutControls.length > 0 && (
        <Section title="Layout settings">
          {layoutControls.map((layout) => (
            <Field key={`${layout.start}-${layout.token || layout.property}`} label={layout.label}>
              <Sel
                value={String(layout.property === 'gap' ? layout.value : layout.columns)}
                onChange={(value) => updateSource(
                  layout.property === 'gap'
                    ? setGeneratedJsxGap(el.jsx, layout, value)
                    : setGeneratedJsxGridColumns(el.jsx, layout, value),
                )}
                options={(layout.property === 'gap' ? [0, 1, 2, 3, 4, 6, 8, 10, 12] : [1, 2, 3, 4, 5, 6])
                  .map((option) => ({
                    value: String(option),
                    label: layout.property === 'gap'
                      ? `${option} spacing unit${option === 1 ? '' : 's'}`
                      : `${option} column${option === 1 ? '' : 's'}`,
                  }))}
              />
            </Field>
          ))}
        </Section>
      )}
      {inspection.lists.map((list) => {
        return (
          <div key={`${list.name}-${list.arrayStart}`}>
            <Section title={`${humanize(list.name)} (${list.items.length} items)`}>
              <p className="text-[10px] leading-relaxed text-gray-400">
                Edit the repeated data used by this part of the component.
              </p>
              {list.items.map((item, itemIndex) => (
                <div key={`${item.start}-${itemIndex}`} className="rounded-lg border border-gray-200 p-2.5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-semibold text-gray-700">Item {itemIndex + 1}</p>
                    <button
                      type="button"
                      disabled={list.items.length === 1}
                      onClick={() => updateSource(removeGeneratedJsxListItem(el.jsx, list, itemIndex))}
                      className="text-[10px] text-red-500 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                  {item.values.map((field) => {
                    const isBoolean = typeof field.value === 'boolean';
                    const isNumber = typeof field.value === 'number';
                    const isLongText = typeof field.value === 'string' && field.value.length > 60;
                    const saveValue = (value) => {
                      const nextValue = isNumber
                        ? (value === '' ? 0 : Number(value))
                        : value;
                      updateSource(replaceJsxRange(el.jsx, field.start, field.end, nextValue));
                    };

                    return (
                      <Field key={field.key} label={humanize(field.key)}>
                        {isImageField(field.key) ? (
                          <ImageUploadField value={formatFieldValue(field.value)} onChange={saveValue} />
                        ) : isBoolean ? (
                          <label className="flex items-center gap-2 text-xs text-gray-600">
                            <input
                              type="checkbox"
                              checked={field.value}
                              onChange={(event) => saveValue(event.target.checked)}
                              className="h-3.5 w-3.5 accent-blue-600"
                            />
                            {field.value ? 'Enabled' : 'Disabled'}
                          </label>
                        ) : isLongText ? (
                          <textarea
                            value={formatFieldValue(field.value)}
                            onChange={(event) => saveValue(event.target.value)}
                            rows={3}
                            className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-300"
                          />
                        ) : (
                          <Inp
                            type={isNumber ? 'number' : 'text'}
                            value={formatFieldValue(field.value)}
                            onChange={saveValue}
                          />
                        )}
                      </Field>
                    );
                  })}
                </div>
              ))}
              <button
                type="button"
                onClick={() => updateSource(addGeneratedJsxListItem(el.jsx, list))}
                className="w-full rounded-md border border-dashed border-blue-300 px-2 py-2 text-[11px] font-medium text-blue-600 hover:bg-blue-50"
              >
                + Add item
              </button>
            </Section>
          </div>
        );
      })}

      {inspection.error && (
        <p role="status" className="mb-3 rounded-md bg-amber-50 p-2.5 text-[10px] leading-relaxed text-amber-800">
          The JSX could not be inspected for editable items. You can still update it in the source editor below.
        </p>
      )}
      {inspection.lists.length === 0 && (
        <ComponentPropsConfig
          key={el.id}
          componentProps={el.componentProps}
          suggestions={inspection.componentProps}
          onChange={(componentProps) => update({ componentProps })}
        />
      )}

      <Section title="Advanced JSX source">
        <details>
          <summary className="cursor-pointer text-[11px] font-medium text-gray-600">
            {inspection.lists.length > 0 ? 'Show component source' : `${el.componentName || 'Generated component'} source`}
          </summary>
          <Field label="Component JSX">
            <textarea
              value={el.jsx || ''}
              onChange={(event) => updateSource(event.target.value)}
              rows={18}
              spellCheck={false}
              className="w-full resize-y rounded-md border border-gray-200 bg-white px-2.5 py-2 font-mono text-[11px] leading-5 focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </Field>
          <p className="mt-2 text-[10px] leading-relaxed text-gray-400">
            The canvas preview updates as you type; syntax errors appear in the preview.
          </p>
        </details>
      </Section>
    </>
  );
}

/* Panel registry */
const PANELS = {
  button:    ButtonProps,
  text:      TextProps,
  radio:     RadioProps,
  checkbox: CheckboxProps,
  heading:   HeadingProps,
  input:     InputProps,
  image:     ImageProps,
  'image-text': ImageTextProps,
  carousel:  CarouselProps,
  card:      CardProps,
  badge:     BadgeProps,
  alert: AlertProps,
  loader: LoaderProps, 
  toggle: ToggleProps,
  divider:   DividerProps,
  modal:     ModalProps,
  popover: PopoverProps,
  navbar:    NavbarProps,
  hero:      HeroProps,
  formgroup: FormGroupProps,
  footer:    FooterProps,
  'generated-jsx': GeneratedJsxProps,
};
 
/* ── Main export */
export default function PropsPanel() {
  const { selectedId, getSelectedRow, getSelectedElement, updateElement, updateRow, globalFont, setGlobalFont } = useBuilderStore();
  const [activeInspectorTab, setActiveInspectorTab] = useState('content');
  const selectedRow = getSelectedRow();
  const selectedEl  = getSelectedElement();
  const ElPanel = selectedEl ? PANELS[selectedEl.type] : null;
  const typeName = selectedEl
    ? selectedEl.type.charAt(0).toUpperCase() + selectedEl.type.slice(1)
    : selectedRow ? 'Row' : '';
  const activeTarget = selectedEl || selectedRow;
  const targetHasAdv = hasAdvancedStyle(activeTarget?.advancedStyle);

  const addCustomFont =useBuilderStore( state=>state.addCustomFont );
  const customFonts = useBuilderStore( state=>state.customFonts );
  const availableFonts=[
      ...FONT_OPTIONS,
      ...customFonts.map(font=>({
      label:font.name,
      value:`'${font.name}'`
    }))
  ];

  useEffect(() => {
    customFonts.forEach((font) => {
      registerFont(font.name, font);
      if (font.dataUrl || font.file) {
        loadCustomFont(font);
      }
    });
  }, [customFonts]);
  
  return (
    <aside className="w-64 shrink-0 bg-white border-l border-gray-200 flex flex-col overflow-hidden min-h-0">
      <div className="px-4 py-3 border-b border-gray-100 shrink-0">
        <p className="text-xs font-semibold text-gray-700">
          {typeName ? `${typeName} Properties` : 'Properties'}
        </p>
      </div>

      {activeTarget && (
        <div className="grid grid-cols-2 border-b border-gray-200 bg-gray-50 shrink-0">
          <button
            type="button"
            onClick={() => setActiveInspectorTab('content')}
            className={`py-2 text-[11px] font-semibold border-b-2 transition-colors ${
              activeInspectorTab === 'content'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Content
          </button>
          <button
            type="button"
            onClick={() => setActiveInspectorTab('advanced')}
            className={`py-2 text-[11px] font-semibold border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              activeInspectorTab === 'advanced'
                ? 'border-blue-600 text-blue-600 bg-white'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            <span>Advanced</span>
            {targetHasAdv && <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />}
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {(!activeTarget || activeInspectorTab === 'content') && (
          <Section title="Global Settings">
            <Field label="Global Font">
              <Sel
                value={globalFont || ''}
                onChange={setGlobalFont}
                options={availableFonts}
              />
            </Field>
            <FontUpload
              variant="simple"
              onFontUpload={async (file) => {
                const fontData = await createFontData(file);
                addCustomFont(fontData);
                loadCustomFont(fontData);
                setGlobalFont(`'${fontData.name}'`);
              }}
            />
          </Section>
        )}
        {!selectedId && (
          <p className="text-xs text-gray-400 text-center mt-8 leading-relaxed">
            Select an element or row<br />to edit its properties
          </p>
        )}

        {activeInspectorTab === 'advanced' && selectedRow && (
          <AdvancedStylePanel
            advancedStyle={selectedRow.advancedStyle}
            onChange={(advancedStyle) => updateRow(selectedRow.id, { advancedStyle })}
          />
        )}

        {activeInspectorTab === 'advanced' && selectedEl && (
          <AdvancedStylePanel
            advancedStyle={selectedEl.advancedStyle}
            onChange={(advancedStyle) => updateElement(selectedEl.id, { advancedStyle })}
          />
        )}

        {activeInspectorTab === 'content' && selectedRow && <RowProps row={selectedRow} />}

        {activeInspectorTab === 'content' && selectedEl && ElPanel && (
          <>
            <ElPanel
              el={selectedEl}
              update={(patch) => updateElement(selectedEl.id, patch)}
            />
            <ResponsiveSection el={selectedEl} update={(patch) => updateElement(selectedEl.id, patch)} />
          </>
        )}
      </div>
    </aside>
  );
}
