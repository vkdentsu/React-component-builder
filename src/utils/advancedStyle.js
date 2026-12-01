const SHADOW_PRESETS = {
  none: '',
  sm: 'var(--theme-shadow-sm, 0 1px 2px 0 rgba(15, 23, 42, 0.05))',
  md: 'var(--theme-shadow-md, 0 4px 6px -1px rgba(15, 23, 42, 0.1), 0 2px 4px -2px rgba(15, 23, 42, 0.06))',
  lg: 'var(--theme-shadow-lg, 0 10px 15px -3px rgba(15, 23, 42, 0.1), 0 4px 6px -4px rgba(15, 23, 42, 0.05))',
  xl: 'var(--theme-shadow-xl, 0 20px 25px -5px rgba(15, 23, 42, 0.12), 0 8px 10px -6px rgba(15, 23, 42, 0.05))',
};

export const BOX_SHADOW_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'sm', label: 'Subtle (SM)' },
  { value: 'md', label: 'Medium (MD)' },
  { value: 'lg', label: 'Large (LG)' },
  { value: 'xl', label: 'Extra Large (XL)' },
  { value: 'custom', label: 'Custom Shadow' },
];

const formatBoxSide = (val, unit = 'px') => {
  if (val === '' || val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str) return null;
  if (/^-?(?:\d+\.?\d*|\.\d+)(?:px|rem|em|%)$/i.test(str) || str === 'auto') {
    return str;
  }
  return `${str}${unit}`;
};

const resolveResponsiveBox = (responsiveBox, device = 'desktop') => {
  if (!responsiveBox || typeof responsiveBox !== 'object') return null;
  if ('top' in responsiveBox || 'right' in responsiveBox || 'bottom' in responsiveBox || 'left' in responsiveBox) {
    return responsiveBox;
  }
  if (device === 'mobile') return responsiveBox.mobile || responsiveBox.tablet || responsiveBox.desktop || null;
  if (device === 'tablet') return responsiveBox.tablet || responsiveBox.desktop || null;
  return responsiveBox.desktop || null;
};

const buildBoxShorthand = (box, defaultSide = '0px') => {
  if (!box || typeof box !== 'object') return undefined;
  const unit = box.unit || 'px';
  const t = formatBoxSide(box.top, unit);
  const r = formatBoxSide(box.right, unit);
  const b = formatBoxSide(box.bottom, unit);
  const l = formatBoxSide(box.left, unit);
  if (t === null && r === null && b === null && l === null) return undefined;
  return `${t ?? defaultSide} ${r ?? defaultSide} ${b ?? defaultSide} ${l ?? defaultSide}`;
};

const buildRadiusShorthand = (radius) => {
  if (!radius || typeof radius !== 'object') return undefined;
  const unit = radius.unit || 'px';
  const tl = formatBoxSide(radius.topLeft, unit);
  const tr = formatBoxSide(radius.topRight, unit);
  const br = formatBoxSide(radius.bottomRight, unit);
  const bl = formatBoxSide(radius.bottomLeft, unit);
  if (tl === null && tr === null && br === null && bl === null) return undefined;
  return `${tl ?? '0px'} ${tr ?? '0px'} ${br ?? '0px'} ${bl ?? '0px'}`;
};

export const resolveBoxShadow = (adv) => {
  if (!adv) return undefined;
  if (adv.boxShadowPreset && adv.boxShadowPreset !== 'none') {
    if (adv.boxShadowPreset === 'custom' && adv.boxShadowCustom) {
      const { x = 0, y = 4, blur = 12, spread = 0, color = 'rgba(15,23,42,0.15)', inset = false } = adv.boxShadowCustom;
      return `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px ${color}`;
    }
    return SHADOW_PRESETS[adv.boxShadowPreset] || undefined;
  }
  return undefined;
};

export function hasAdvancedStyle(adv) {
  if (!adv || typeof adv !== 'object') return false;
  return Boolean(
    adv.margin ||
    adv.padding ||
    (adv.backgroundType && adv.backgroundType !== 'none') ||
    (adv.borderStyle && adv.borderStyle !== 'none') ||
    adv.borderRadius ||
    (adv.boxShadowPreset && adv.boxShadowPreset !== 'none') ||
    (adv.opacity !== undefined && adv.opacity !== '' && Number(adv.opacity) !== 1) ||
    adv.hoverScale ||
    adv.hoverTranslateY ||
    adv.hoverOpacity ||
    adv.hoverBgColor ||
    adv.hoverBorderColor ||
    (adv.hoverShadowPreset && adv.hoverShadowPreset !== 'none') ||
    (adv.zIndex !== undefined && adv.zIndex !== '') ||
    (adv.position && adv.position !== 'static') ||
    (adv.overflow && adv.overflow !== 'visible') ||
    adv.cssId ||
    adv.cssClasses ||
    adv.customCss
  );
}

export function resolveAdvancedStyleObject(adv, device = 'desktop') {
  if (!adv || typeof adv !== 'object') return {};
  const style = {};

  const marginVal = buildBoxShorthand(resolveResponsiveBox(adv.margin, device));
  if (marginVal) style.margin = marginVal;

  const paddingVal = buildBoxShorthand(resolveResponsiveBox(adv.padding, device));
  if (paddingVal) style.padding = paddingVal;

  if (adv.backgroundType === 'classic' && adv.backgroundColor) {
    style.backgroundColor = adv.backgroundColor;
  } else if (adv.backgroundType === 'gradient') {
    const start = adv.gradientStart || '#2563eb';
    const end = adv.gradientEnd || '#7c3aed';
    if (adv.gradientType === 'radial') {
      style.backgroundImage = `radial-gradient(circle, ${start}, ${end})`;
    } else {
      const angle = Number.isFinite(Number(adv.gradientAngle)) ? Number(adv.gradientAngle) : 135;
      style.backgroundImage = `linear-gradient(${angle}deg, ${start}, ${end})`;
    }
  }

  if (adv.borderStyle && adv.borderStyle !== 'none') {
    style.borderStyle = adv.borderStyle;
    const bw = buildBoxShorthand(adv.borderWidth, '1px');
    style.borderWidth = bw || '1px';
    if (adv.borderColor) style.borderColor = adv.borderColor;
  }

  const radiusVal = buildRadiusShorthand(adv.borderRadius);
  if (radiusVal) style.borderRadius = radiusVal;

  const shadowVal = resolveBoxShadow(adv);
  if (shadowVal) style.boxShadow = shadowVal;

  if (adv.opacity !== undefined && adv.opacity !== '' && Number(adv.opacity) !== 1) {
    style.opacity = Math.min(1, Math.max(0, Number(adv.opacity)));
  }

  if (adv.zIndex !== undefined && adv.zIndex !== '') {
    style.zIndex = Number(adv.zIndex);
  }
  if (adv.position && adv.position !== 'static') {
    style.position = adv.position;
  }
  if (adv.overflow && adv.overflow !== 'visible') {
    style.overflow = adv.overflow;
  }

  const hasHover =
    adv.hoverScale ||
    adv.hoverTranslateY ||
    adv.hoverOpacity ||
    adv.hoverBgColor ||
    adv.hoverBorderColor ||
    (adv.hoverShadowPreset && adv.hoverShadowPreset !== 'none');

  if (hasHover || adv.transitionDuration) {
    const duration = Number.isFinite(Number(adv.transitionDuration)) ? Number(adv.transitionDuration) : 200;
    style.transition = `all ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
  }

  return style;
}

export function sanitizeCustomCss(css, selectorRef) {
  if (typeof css !== 'string' || !css.trim()) return '';
  const cleaned = css
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import\b[^;]*;?/gi, '')
    .trim();
  if (!cleaned) return '';

  if (/\bselector\b/.test(cleaned)) {
    return cleaned.replace(/\bselector\b/g, selectorRef);
  }
  if (cleaned.includes('{')) {
    return cleaned;
  }
  return `${selectorRef} {\n  ${cleaned}\n}`;
}

export function getAdvancedCssRules(adv, targetSelector) {
  if (!adv || typeof adv !== 'object' || !targetSelector) return '';
  const rules = [];

  const hoverDecls = [];
  const transforms = [];
  if (adv.hoverScale && Number(adv.hoverScale) !== 1) {
    transforms.push(`scale(${adv.hoverScale})`);
  }
  if (adv.hoverTranslateY) {
    const ty = formatBoxSide(adv.hoverTranslateY, 'px');
    if (ty) transforms.push(`translateY(${ty})`);
  }
  if (transforms.length > 0) {
    hoverDecls.push(`transform: ${transforms.join(' ')} !important;`);
  }
  if (adv.hoverOpacity !== undefined && adv.hoverOpacity !== '') {
    hoverDecls.push(`opacity: ${adv.hoverOpacity} !important;`);
  }
  if (adv.hoverBgColor) {
    hoverDecls.push(`background-color: ${adv.hoverBgColor} !important;`);
  }
  if (adv.hoverBorderColor) {
    hoverDecls.push(`border-color: ${adv.hoverBorderColor} !important;`);
  }
  if (adv.hoverShadowPreset && adv.hoverShadowPreset !== 'none') {
    const hs = SHADOW_PRESETS[adv.hoverShadowPreset];
    if (hs) hoverDecls.push(`box-shadow: ${hs} !important;`);
  }
  if (hoverDecls.length > 0) {
    rules.push(`${targetSelector}:hover {\n  ${hoverDecls.join('\n  ')}\n}`);
  }

  if (adv.customCss) {
    const custom = sanitizeCustomCss(adv.customCss, targetSelector);
    if (custom) rules.push(custom);
  }

  return rules.join('\n');
}

export function getResponsiveBoxCssRules(adv, targetSelector) {
  if (!adv || typeof adv !== 'object' || !targetSelector) return '';
  const blocks = [];

  const tabletDecls = [];
  const mobileDecls = [];

  const tabletMargin = buildBoxShorthand(adv.margin?.tablet);
  const tabletPadding = buildBoxShorthand(adv.padding?.tablet);
  if (tabletMargin) tabletDecls.push(`margin: ${tabletMargin};`);
  if (tabletPadding) tabletDecls.push(`padding: ${tabletPadding};`);

  const mobileMargin = buildBoxShorthand(adv.margin?.mobile);
  const mobilePadding = buildBoxShorthand(adv.padding?.mobile);
  if (mobileMargin) mobileDecls.push(`margin: ${mobileMargin};`);
  if (mobilePadding) mobileDecls.push(`padding: ${mobilePadding};`);

  if (tabletDecls.length > 0) {
    blocks.push(`@media (max-width: 1023px) {\n  ${targetSelector} {\n    ${tabletDecls.join('\n    ')}\n  }\n}`);
  }
  if (mobileDecls.length > 0) {
    blocks.push(`@media (max-width: 639px) {\n  ${targetSelector} {\n    ${mobileDecls.join('\n    ')}\n  }\n}`);
  }

  return blocks.join('\n');
}

export function getAdvancedAttributes(adv, fallbackId) {
  const rawId = typeof adv?.cssId === 'string' ? adv.cssId.trim().replace(/[^A-Za-z0-9_-]/g, '') : '';
  const rawClasses = typeof adv?.cssClasses === 'string'
    ? adv.cssClasses
        .split(/\s+/)
        .map((c) => c.trim().replace(/[^A-Za-z0-9_-]/g, ''))
        .filter(Boolean)
        .join(' ')
    : '';
  return {
    id: rawId || fallbackId || undefined,
    className: rawClasses,
  };
}

