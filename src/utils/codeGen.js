import {
  getAdvancedAttributes,
  getAdvancedCssRules,
  getResponsiveBoxCssRules,
  hasAdvancedStyle,
  resolveAdvancedStyleObject,
} from './advancedStyle';
import { getFooterColors, getFooterNavigationGroups, normalizeFooterHref, parseFooterSocialLinks } from './footerUtils.js';
import { createGeneratedJsxPreviewDocument } from './generatedJsxPreview.js';
import { COMPONENT_ANIMATION_CSS, getComponentAnimationStyle } from './componentAnimations.js';


const roundedMap = { none: 'rounded-none', sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', full: 'rounded-full' };
const paddingMap = { sm: 'px-3 py-1.5', md: 'px-4 py-2', lg: 'px-6 py-3' };
const alignMap = { left: 'text-left', center: 'text-center', right: 'text-right' };

const resolveResponsiveValue = (value, device) => {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if (device === 'mobile') return value.mobile ?? value.tablet ?? value.desktop ?? '';
    if (device === 'tablet') return value.tablet ?? value.desktop ?? value.mobile ?? '';
    return value.desktop ?? value.tablet ?? value.mobile ?? '';
  }
  return value;
};

const resolveResponsiveFontWeight = (value, device) => {
  const resolved = resolveResponsiveValue(value, device);
  if (resolved === '' || resolved === null || resolved === undefined) return undefined;
  if (typeof resolved === 'number') return resolved;

  const normalized = String(resolved).toLowerCase();
  if (normalized === 'bold') return 700;
  if (normalized === 'medium') return 500;
  if (normalized === 'normal') return 400;
  if (['100', '200', '300', '400', '500', '600', '700', '800', '900'].includes(normalized)) {
    return Number(normalized);
  }

  return resolved;
};

const getFontWeightClass = (value, device = 'mobile', prefix = '') => {
  const resolved = resolveResponsiveFontWeight(value, device);
  const normalized = String(resolved ?? '').toLowerCase();

  if (resolved === 700 || normalized === 'bold') {
    return `${prefix}font-bold`;
  }

  if (resolved === 500 || normalized === 'medium') {
    return `${prefix}font-medium`;
  }

  if (
    resolved === 400 ||
    normalized === 'normal' ||
    resolved === undefined
  ) {
    return `${prefix}font-normal`;
  }

  return `${prefix}font-[${resolved}]`;
};

const getResponsiveTypographyClasses = (fontSize, fontWeight, lineHeight) => {
  const classes = [];

  const baseFontSize = resolveResponsiveValue(fontSize, 'mobile');
  if (baseFontSize !== '' && baseFontSize !== undefined && baseFontSize !== null) {
    classes.push(`text-[${baseFontSize}px]`);
  }

  const tabletFontSize = resolveResponsiveValue(fontSize, 'tablet');
  if (tabletFontSize !== '' && tabletFontSize !== undefined && tabletFontSize !== null && tabletFontSize !== baseFontSize) {
    classes.push(`md:text-[${tabletFontSize}px]`);
  }

  const desktopFontSize = resolveResponsiveValue(fontSize, 'desktop');
  if (desktopFontSize !== '' && desktopFontSize !== undefined && desktopFontSize !== null && desktopFontSize !== tabletFontSize && desktopFontSize !== baseFontSize) {
    classes.push(`lg:text-[${desktopFontSize}px]`);
  }

  const baseLineHeight = resolveResponsiveValue(lineHeight, 'mobile');
  if (baseLineHeight !== '' && baseLineHeight !== undefined && baseLineHeight !== null) {
    classes.push(`leading-[${baseLineHeight}]`);
  }

  const tabletLineHeight = resolveResponsiveValue(lineHeight, 'tablet');
  if (tabletLineHeight !== '' && tabletLineHeight !== undefined && tabletLineHeight !== null && tabletLineHeight !== baseLineHeight) {
    classes.push(`md:leading-[${tabletLineHeight}]`);
  }

  const desktopLineHeight = resolveResponsiveValue(lineHeight, 'desktop');
  if (desktopLineHeight !== '' && desktopLineHeight !== undefined && desktopLineHeight !== null && desktopLineHeight !== tabletLineHeight && desktopLineHeight !== baseLineHeight) {
    classes.push(`lg:leading-[${desktopLineHeight}]`);
  }

  const mobileWeightClass = getFontWeightClass(fontWeight, 'mobile');
  classes.push(mobileWeightClass);

  const tabletWeightClass = getFontWeightClass(
    fontWeight,
    'tablet',
    'md:'
  );

  if (
    tabletWeightClass.replace('md:', '') !== mobileWeightClass
  ) {
    classes.push(tabletWeightClass);
  }

  const desktopWeightClass = getFontWeightClass(
    fontWeight,
    'desktop',
    'lg:'
  );

  if (
    desktopWeightClass.replace('lg:', '') !==
    tabletWeightClass.replace('md:', '')
  ) {
    classes.push(desktopWeightClass);
  }

  return classes.join(' ');
};

// ── Helper-component registry ──────────────────────────────────────────
// Some elements (e.g. navbar) need their own local React state (a mobile
// menu toggle) in the exported code. Rather than lifting that state up into
// the top-level component, we extract each into a small named sub-component
// defined above the main export. This registry collects those definitions
// during a single generateJSX() call and resets at the start of the next.
let _helperComponents = [];
let _navbarCounter = 0;
let _carouselCounter = 0;
let _advancedCssRules = [];
let _needsAnimationCss = false;

function resetHelperRegistry() {
  _helperComponents = [];
  _navbarCounter = 0;
  _carouselCounter = 0;
  _advancedCssRules = [];
  _needsAnimationCss = false;
}
function nextNavbarName() {
  _navbarCounter += 1;
  return _navbarCounter === 1 ? 'Navbar' : `Navbar${_navbarCounter}`;
}
function registerHelperComponent(name, definition) {
  _helperComponents.push(definition);
}
function nextCarouselName() {
  _carouselCounter += 1;
  return _carouselCounter === 1 ? 'Carousel' : `Carousel${_carouselCounter}`;
}

function carouselToJSX(el, indent, hide) {
  const componentName = nextCarouselName();
  const carouselId = `carousel-${String(el.id || componentName).replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const slides = Array.isArray(el.slides)
    ? el.slides.filter((slide) => slide && typeof slide === 'object')
    : [];
  const duration = Math.max(0.1, Math.min(Number(el.transitionDuration) || 0.5, 3));
  const interval = Math.max(1, Math.min(Number(el.interval) || 5, 60)) * 1000;
  const slideWidth = Math.max(1, Math.min(Number(el.slideWidth) || 30, 100));
  const slideGap = Math.max(0, Math.min(Number(el.slideGap ?? 16) || 0, 64));
  const textAlign = ['left', 'center', 'right'].includes(el.textAlign) ? el.textAlign : 'left';
  const scaleActiveSlide = el.activeScale !== false;
  const activeScale = Math.max(1.02, Math.min(Number(el.activeScaleValue ?? (typeof el.activeScale === 'number' ? el.activeScale : 1.06)) || 1.06, 1.2));
  const activeBorder = el.activeBorder !== false;
  const activeBorderColor = el.activeBorderColor || '#2563eb';
  const activeHighlight = el.activeHighlight !== false;
  const getDeviceVisibility = (key, legacyKey) => {
    const visibility = el[key] || {};
    const fallback = el[legacyKey] !== false;
    return {
      mobile: visibility.mobile ?? fallback,
      tablet: visibility.tablet ?? fallback,
      desktop: visibility.desktop ?? fallback,
    };
  };
  const responsiveDisplayClass = (visibility, display) => [
    visibility.mobile ? display : 'hidden',
    `sm:${visibility.tablet ? display : 'hidden'}`,
    `lg:${visibility.desktop ? display : 'hidden'}`,
  ].join(' ');
  const arrowsVisibility = getDeviceVisibility('showArrowsByDevice', 'showArrows');
  const dotsVisibility = getDeviceVisibility('showDotsByDevice', 'showDots');
  const arrowsDisplayClass = responsiveDisplayClass(arrowsVisibility, 'grid');
  const dotsDisplayClass = responsiveDisplayClass(dotsVisibility, 'flex');
  const showArrows = Object.values(arrowsVisibility).some(Boolean);
  const showDots = Object.values(dotsVisibility).some(Boolean);
  const overlayPosition = ['top-left', 'top-center', 'top-right', 'center-left', 'center', 'center-right', 'bottom-left', 'bottom-center', 'bottom-right'].includes(el.textOverlayPosition)
    ? el.textOverlayPosition
    : 'bottom-left';
  const [overlayVertical, overlayHorizontal = 'center'] = overlayPosition === 'center' ? ['center', 'center'] : overlayPosition.split('-');
  const overlayPositionStyle = {
    justifyContent: overlayVertical === 'top' ? 'flex-start' : overlayVertical === 'bottom' ? 'flex-end' : 'center',
    alignItems: overlayHorizontal === 'left' ? 'flex-start' : overlayHorizontal === 'right' ? 'flex-end' : 'center',
    textAlign: overlayHorizontal === 'left' ? 'left' : overlayHorizontal === 'right' ? 'right' : 'center',
  };
  const isFade = el.transition === 'fade';
  const animationStyle = getComponentAnimationStyle(el);
  if (Object.keys(animationStyle).length > 0 || isFade) _needsAnimationCss = true;
  const slideContent = (slide, activeExpression) => el.textOverlay
    ? `{${slide}.image ? <div className="relative w-full overflow-hidden rounded-lg">
        <div className="relative h-80 w-full overflow-hidden rounded-lg">
          <img key={${slide}.image} draggable={false} src={${slide}.image} alt={${slide}.alt || ""} className="block h-full w-full object-cover" style={{...${JSON.stringify(animationStyle)}, userSelect: "none"}} />
        </div>
        <div className="absolute inset-0 flex flex-col rounded-lg bg-gradient-to-t from-black/75 via-black/10 to-transparent p-5 text-white" style={{...${JSON.stringify(overlayPositionStyle)}, ...(${activeExpression} ? ${JSON.stringify(animationStyle)} : {})}}>
          {${slide}.title && <h3 className="m-0 text-lg font-semibold">{${slide}.title}</h3>}
          {${slide}.text && <p className="mb-0 mt-1 text-sm leading-relaxed">{${slide}.text}</p>}
        </div>
      </div> : <div className="px-5 py-4" style={{...((${activeExpression}) ? ${JSON.stringify(animationStyle)} : {}), textAlign: "${textAlign}"}}>
          {${slide}.title && <h3 className="m-0 text-lg font-semibold text-gray-900">{${slide}.title}</h3>}
          {${slide}.text && <p className="mb-0 mt-1 text-sm leading-relaxed text-gray-600">{${slide}.text}</p>}
        </div>}`
    : `{${slide}.image && <div className="h-80 w-full overflow-hidden rounded-lg">
          <img key={${slide}.image} draggable={false} src={${slide}.image} alt={${slide}.alt || ""} className="block h-full w-full object-cover" style={{...${JSON.stringify(animationStyle)}, userSelect: "none"}} />
        </div>}
        <div className="px-5 py-4" style={{...((${activeExpression}) ? ${JSON.stringify(animationStyle)} : {}), textAlign: "${textAlign}"}}>
          {${slide}.title && <h3 className="m-0 text-lg font-semibold text-gray-900">{${slide}.title}</h3>}
          {${slide}.text && <p className="mb-0 mt-1 text-sm leading-relaxed text-gray-600">{${slide}.text}</p>}
        </div>`;
  const activeSlideStyle = (isActive) => `transform: ${scaleActiveSlide ? `((${isActive}) ? "scale(${activeScale})" : "scale(1)")` : '"scale(1)"'}, transition: "transform ${duration}s ease, box-shadow ${duration}s ease, outline-color ${duration}s ease", zIndex: (${isActive}) ? 1 : 0, outline: ((${isActive}) && ${activeBorder}) ? ${JSON.stringify(`2px solid ${activeBorderColor}`)} : "2px solid transparent", boxShadow: ((${isActive}) && ${activeHighlight}) ? "0 12px 30px rgba(37, 99, 235, 0.25)" : "none"`;

  const componentDefinition = `function ${componentName}() {
  const slides = ${JSON.stringify(slides)};
  const [activeIndex, setActiveIndex] = React.useState(0);
  const swipeStart = React.useRef(null);
  const suppressClick = React.useRef(false);
  React.useEffect(() => {
    if (${el.autoPlay === true} && slides.length > 1) {
      const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % slides.length), ${interval});
      return () => window.clearInterval(timer);
    }
    return undefined;
  }, []);
  if (!slides.length) return null;
  const safeIndex = activeIndex % slides.length;
  const activeSlide = slides[safeIndex] || slides[0];
  const adjacentSlides = [-1, 0, 1].map((offset) => {
    const index = (safeIndex + offset + slides.length) % slides.length;
    return { slide: slides[index], index, offset };
  });
  const goTo = (index) => setActiveIndex((index + slides.length) % slides.length);
  const handlePointerDown = (event) => {
    if (event.button !== 0 || event.target.closest("button, a, input, textarea, select")) return;
    event.preventDefault();
    event.stopPropagation();
    swipeStart.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerUp = (event) => {
    if (!swipeStart.current) return;
    const deltaX = event.clientX - swipeStart.current.x;
    const deltaY = event.clientY - swipeStart.current.y;
    swipeStart.current = null;
    if (Math.abs(deltaX) >= 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
      suppressClick.current = true;
      goTo(activeIndex + (deltaX < 0 ? 1 : -1));
    }
    event.stopPropagation();
  };
  return (
    <section id="${carouselId}" data-carousel-id="${carouselId}" aria-label="Image carousel" aria-roledescription="carousel" className="${hide} relative w-full overflow-hidden rounded-xl bg-white" style={{...${JSON.stringify(animationStyle)}, touchAction: "pan-y"}} onPointerDown={handlePointerDown} onPointerUp={handlePointerUp} onPointerCancel={() => { swipeStart.current = null; }} onClick={(event) => { if (!suppressClick.current) return; suppressClick.current = false; event.stopPropagation(); }} onDragStart={(event) => event.preventDefault()}>
      ${isFade
        ? `<article id={\`${carouselId}-slide-\${safeIndex + 1}\`} key={safeIndex} className="cb-carousel-motion w-full rounded-lg" style={{animation: "cbCarouselFade ${duration}s ease both", width: "${slideWidth}%", margin: "0 auto", ${activeSlideStyle(true)}}}>
        ${slideContent('activeSlide', 'true')}
      </article>`
        : `<div className="cb-carousel-motion flex w-full items-center justify-center py-10" style={{gap: "${slideGap}px", transition: "transform ${duration}s ease"}}>
        {adjacentSlides.map(({ slide, index, offset }) => (
          <article id={\`${carouselId}-slide-\${offset + 2}-\${index + 1}\`} key={offset} className="shrink-0 rounded-lg" style={{flex: "0 0 ${slideWidth}%", ${activeSlideStyle('offset === 0')}}}>
            ${slideContent('slide', 'offset === 0')}
          </article>
        ))}
      </div>`}
      {slides.length > 1 && ${showArrows} && <>
        <button type="button" aria-label="Previous slide" onClick={() => goTo(activeIndex - 1)} className="${arrowsDisplayClass} absolute left-3 top-1/3 rounded-full bg-black/50 px-3 py-2 text-white">‹</button>
        <button type="button" aria-label="Next slide" onClick={() => goTo(activeIndex + 1)} className="${arrowsDisplayClass} absolute right-3 top-1/3 rounded-full bg-black/50 px-3 py-2 text-white">›</button>
      </>}
      {slides.length > 1 && ${showDots} && <div className="${dotsDisplayClass} justify-center gap-2 pb-3" role="group" aria-label="Choose carousel slide">
        {slides.map((_, index) => <button key={index} type="button" aria-label={\`Go to slide \${index + 1}\`} aria-current={index === safeIndex} onClick={() => goTo(index)} className={\`h-2.5 w-2.5 rounded-full \${index === safeIndex ? "bg-blue-600" : "bg-gray-300"}\`} />)}
      </div>}
    </section>
  );
}`;
  registerHelperComponent(componentName, componentDefinition);
  return `${indent}<${componentName} />`;
}

const hideClasses = (hideOn) => {
  const cls = [];
  if (hideOn?.mobile) cls.push('sm:block hidden');
  if (hideOn?.tablet) cls.push('md:block sm:hidden');
  if (hideOn?.desktop) cls.push('lg:hidden');
  return cls.join(' ');
};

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
    .map((label) => ({ label, type: 'input', placeholder: '', required: false, inputType: 'text', validationType: 'none', validationRegex: '', validationMessage: '', icon: 'none' }));
};

const escapeAttr = (value) => String(value || '').replace(/"/g, '&quot;');

const formFieldIconLabel = (iconName) => {
  switch (iconName) {
    case 'mail':
      return './assets/icons/mail.svg';
    case 'lock':
      return './assets/icons/lock.svg';
    case 'user':
      return './assets/icons/user.svg';
    default:
      return './assets/icons/default.svg';
  }
};

const passwordFieldToJSX = (field, indent, label, index) => {
  const fieldId = `field-${index}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const hasIcon = field.icon && field.icon !== 'none';
  const iconMarkup = hasIcon
    ? `${indent}<span className="absolute inset-y-0 left-0 flex items-center pl-3">
${indent}  <img
${indent}    src="${formFieldIconLabel(field.icon)}"
${indent}    alt="${field.icon}"
${indent}    className="w-5 h-5"
${indent}  />
${indent}</span>
`
    : '';
  const inputClass = hasIcon
    ? 'border border-gray-300 rounded-md px-3 py-2 pl-10 pr-10 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500'
    : 'border border-gray-300 rounded-md px-3 py-2 pr-10 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

  return `${indent}{(() => {
${indent}  const [showPassword, setShowPassword] = React.useState(false);
${indent}  return (
${indent}    <div className="flex flex-col gap-1">
${indent}      <label htmlFor="${fieldId}" className="text-sm font-medium text-gray-700">${label}${field.required ? ' *' : ''}</label>
${indent}      <div className="relative">
${iconMarkup}${indent}      <input id="${fieldId}" name="${fieldId}" type={showPassword ? 'text' : 'password'} placeholder="${field.placeholder || `Enter ${label.toLowerCase()}`}" className="${inputClass}" ${field.required ? ' required' : ''} aria-required="${field.required ? 'true' : 'false'}" />
${indent}        <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword((value) => !value)}>
${indent}          {showPassword ? (
${indent}            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
${indent}              <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 012.152-3.292m3.358-2.358A9.956 9.956 0 0112 5c4.478 0 8.268 2.943 9.543 7a9.97 9.97 0 01-4.043 5.197M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
${indent}            </svg>
${indent}          ) : (
${indent}            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
${indent}              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
${indent}              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
${indent}            </svg>
${indent}          )}
${indent}        </button>
${indent}      </div>
${indent}    </div>
${indent}  );
${indent}})()}`;
};

const formFieldToJSX = (field, indent, index, typography = {}) => {
  const label = field.label || `Field ${index + 1}`;
  const labelClass = typography.label || 'text-sm font-medium text-gray-700';
  const checkboxClass = typography.checkbox || labelClass;
  const fieldId = `field-${index}-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const invalidAttr = field.validationMessage
    ? `
        onInvalid={(e) => {
          e.target.setCustomValidity("${escapeAttr(field.validationMessage)}");
        }}
        onInput={(e) => {
          e.target.setCustomValidity("");
        }}`
    : '';
  switch (field.type) {
    case 'textarea':
      return `${indent}<div className="flex flex-col gap-1">
    ${indent}  <label htmlFor="${fieldId}" className="${labelClass}">${label}${field.required ? ' *' : ''}</label>
    ${indent}  <textarea
    ${indent}    id="${fieldId}"
    ${indent}    name="${fieldId}"
    ${indent}    placeholder="${field.placeholder || `Enter ${label.toLowerCase()}`}"
    ${indent}    className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 w-full focus:ring-blue-500 min-h-[96px]"
    ${indent}    ${field.required ? 'required' : ''}
    ${indent}    aria-required="${field.required ? 'true' : 'false'}"
    ${indent}  />
    ${indent}</div>`;
    case 'dropdown': {
      const options = (field.options || '').split(',').map((opt) => opt.trim()).filter(Boolean);
      const opts = options.length ? options.map((opt) => `${indent}    <option value="${opt}">${opt}</option>`).join('\n') : `${indent}    <option value="">Select</option>`;
      return `${indent}<div className="flex flex-col gap-1">
      ${indent}  <label htmlFor="${fieldId}" className="${labelClass}">${label}${field.required ? ' *' : ''}</label>
      ${indent}  <select
      ${indent}    id="${fieldId}"
      ${indent}    name="${fieldId}"
      ${indent}    className="border border-gray-300 rounded-md px-3 py-2 w-full text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      ${indent}    ${field.required ? 'required' : ''}
      ${indent}    aria-required="${field.required ? 'true' : 'false'}"
      ${indent}  >
      ${opts}
      ${indent}  </select>
      ${indent}</div>`;
    }
    case 'checkbox':
      return `${indent}<div className="flex items-center gap-2">
    ${indent}  <input
    ${indent}    type="checkbox"
    ${indent}    id="${fieldId}"
    ${indent}    name="${fieldId}"
    ${indent}    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
    ${indent}    ${field.required ? 'required' : ''}
    ${indent}    aria-required="${field.required ? 'true' : 'false'}"
    ${indent}  />
    ${indent}  <label htmlFor="${fieldId}" className="${checkboxClass}">${label}${field.required ? ' *' : ''}</label>
    ${indent}</div>`;
    default: {
      const inputType = field.inputType || 'text';
      if (inputType === 'password') {
        return passwordFieldToJSX(field, indent, label, index).replace('text-sm font-medium text-gray-700', labelClass);
      }

      const hasIcon = field.icon && field.icon !== 'none';
      const iconMarkup = hasIcon
        ? `${indent}<span className="absolute inset-y-0 left-0 flex items-center pl-3">
      ${indent}  <img
      ${indent}    src="${formFieldIconLabel(field.icon)}"
      ${indent}    alt="${field.icon}"
      ${indent}    className="w-5 h-5"
      ${indent}  />
      ${indent}</span>
      `
        : '';
      const patternAttr = field.validationRegex
        ? ` pattern="${escapeAttr(field.validationRegex)}"`
        : '';
      const message = escapeAttr(field.validationMessage || '');
      const titleAttr =
        field.validationRegex && message
          ? ` title="${message}"`
          : '';
      const inputClass = hasIcon
        ? 'border border-gray-300 rounded-md px-3 py-2 pl-10 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500'
        : 'border border-gray-300 rounded-md px-3 py-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-blue-500';

      return `${indent}<div className="flex flex-col gap-1">
      ${indent}  <label
      ${indent}    htmlFor="${fieldId}"
      ${indent}    className="${labelClass}"
      ${indent}  >
      ${indent}    ${label}${field.required ? ' *' : ''}
      ${indent}  </label>
      ${indent}  <div className="relative">
      ${iconMarkup}${indent}    <input
      ${indent}      id="${fieldId}"
      ${indent}      name="${fieldId}"
      ${indent}      type="${inputType}"
      ${indent}      placeholder="${field.placeholder || `Enter ${label.toLowerCase()}`}"
      ${indent}      className="${inputClass}"
      ${indent}      ${patternAttr}
      ${indent}      ${titleAttr}
      ${indent}      ${field.required ? 'required' : ''}
      ${indent}      aria-required="${field.required ? 'true' : 'false'}"
      ${indent}      ${invalidAttr}
      ${indent}    />
      ${indent}  </div>
      ${indent}</div>`;
    }
  }
};

const footerToJSX = (el, indent, hide) => {
  const layout = ['columns', 'centered', 'simple'].includes(el.layout) ? el.layout : 'simple';
  const isColumns = layout === 'columns';
  const groups = getFooterNavigationGroups(el);
  const socialLinks = parseFooterSocialLinks(el.socialLinks);
  const columnCount = Math.max(1, Math.min(Number(el.linkColumns) || 3, 4, groups.length || 1));
  const padding = { sm: 24, md: 40, lg: 56 }[el.padding] || 24;
  const footerColors = getFooterColors(el);
  const align = layout === 'centered' ? 'center' :
    ['left', 'center', 'right'].includes(el.textAlign) ? el.textAlign : 'left';
  const escapeJsx = (value) => `{${JSON.stringify(String(value ?? ''))}}`;
  const linkGroupsJSX = groups.map((group) => {
    const links = group.links.map(({ label, href }) =>
      `${indent}        <a href={${JSON.stringify(href)}} className="text-sm opacity-75 hover:opacity-100 hover:underline">${escapeJsx(label)}</a>`
    ).join('\n');
    return `${indent}      <div className="flex flex-col gap-2">
${group.title ? `${indent}        <h3 className="mb-1 text-sm font-semibold">${escapeJsx(group.title)}</h3>\n` : ''}${links}
${indent}      </div>`;
  }).join('\n');
  const socialsJSX = socialLinks.map(({ label, href }) =>
    `${indent}      <a href={${JSON.stringify(href)}} target="_blank" rel="noopener noreferrer" className="rounded-full border border-current/20 px-3 py-1 text-xs opacity-80 hover:opacity-100">${escapeJsx(label)}</a>`
  ).join('\n');
  const emailHref = el.contactEmail ? normalizeFooterHref(`mailto:${String(el.contactEmail).trim()}`) : null;
  const phoneHref = el.contactPhone ? normalizeFooterHref(`tel:${String(el.contactPhone).trim()}`) : null;
  const linkGridClasses = `grid grid-cols-1 gap-6${columnCount > 1 ? ` sm:grid-cols-2 lg:grid-cols-${columnCount}` : ''}`;
  const rootClass = `${hide ? `${hide} ` : ''}w-full rounded-lg px-6${el.shadow ? ' shadow-md' : ''}`;
  const divider = el.showDivider ? '1px solid var(--theme-border, rgba(0,0,0,0.12))' : 'none';
  const brandContent = `${el.logoUrl || el.brand ? `${indent}      <div className="mb-3 flex items-center gap-2">${el.logoUrl ? `<img src={${JSON.stringify(el.logoUrl)}} alt=${JSON.stringify(el.brand ? `${el.brand} logo` : 'Footer logo')} className="h-8 w-auto object-contain" />` : ''}${el.brand ? `<span className="text-lg font-bold">${escapeJsx(el.brand)}</span>` : ''}</div>\n` : ''}${el.description ? `${indent}      <p className="mb-4 max-w-sm text-sm leading-relaxed opacity-75">${escapeJsx(el.description)}</p>\n` : ''}${emailHref || phoneHref || el.address ? `${indent}      <div className="flex flex-col gap-1 text-sm opacity-75">${emailHref ? `<a href={${JSON.stringify(emailHref)}} className="hover:underline">${escapeJsx(String(el.contactEmail).trim())}</a>` : ''}${phoneHref ? `<a href={${JSON.stringify(phoneHref)}} className="hover:underline">${escapeJsx(String(el.contactPhone).trim())}</a>` : ''}${el.address ? `<span>${escapeJsx(el.address)}</span>` : ''}</div>\n` : ''}${socialLinks.length ? `${indent}      <div className="mt-4 flex flex-wrap gap-2">${socialsJSX}\n${indent}      </div>\n` : ''}`;
  const alignmentClass = { left: 'items-start', center: 'items-center', right: 'items-end' }[align];
  const textAlignmentClass = { left: 'text-left', center: 'text-center', right: 'text-right' }[align];
  const brandAlignmentClass = isColumns
    ? `flex flex-col items-center text-center md:${alignmentClass} md:${textAlignmentClass}`
    : `flex flex-col ${alignmentClass} ${textAlignmentClass}`;
  const mainClass = isColumns ? 'mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 md:grid-cols-[minmax(0,1.25fr)_minmax(0,2fr)]' : `mx-auto flex w-full max-w-6xl flex-col ${alignmentClass} gap-5`;
  const navClass = isColumns ? linkGridClasses : 'flex flex-wrap justify-center gap-x-8 gap-y-5';
  const copyright = el.copyright
    ? `${indent}    <div className="mx-auto mt-8 w-full max-w-6xl pt-4${el.showDivider ? ' border-t border-current/15' : ''} text-sm opacity-70">${escapeJsx(el.copyright)}</div>\n`
    : '';

  return `${indent}<footer className="${rootClass}" style={{backgroundColor:${JSON.stringify(footerColors.background)},color:${JSON.stringify(footerColors.color)},textAlign:${JSON.stringify(align)},paddingTop:${padding},paddingBottom:${padding},borderTop:${JSON.stringify(divider)}}}>\n${indent}  <div className="${mainClass}">\n${indent}    <div className="${brandAlignmentClass}">\n${brandContent}${indent}    </div>\n${groups.length ? `${indent}    <nav aria-label="Footer navigation" className="${navClass}">\n${linkGroupsJSX}\n${indent}    </nav>\n` : ''}${indent}  </div>\n${copyright}${indent}</footer>`;
};

const elToJSX = (el, indent = '          ') => {
  if (!hasAdvancedStyle(el.advancedStyle)) {
    return elInnerToJSX(el, indent);
  }
  const inner = elInnerToJSX(el, indent + '  ');
  const advStyle = resolveAdvancedStyleObject(el.advancedStyle, 'desktop');
  const advAttrs = getAdvancedAttributes(el.advancedStyle, `el-${el.id}`);
  const css = [
    getAdvancedCssRules(el.advancedStyle, `#${advAttrs.id}`),
    getResponsiveBoxCssRules(el.advancedStyle, `#${advAttrs.id}`),
  ].filter(Boolean).join('\n');
  if (css) _advancedCssRules.push(css);

  const idAttr = advAttrs.id ? ` id="${advAttrs.id}"` : '';
  const clsAttr = advAttrs.className ? ` className="${advAttrs.className}"` : '';
  const styleAttr = Object.keys(advStyle).length > 0 ? ` style={${JSON.stringify(advStyle)}}` : '';
  return `${indent}<div${idAttr}${clsAttr}${styleAttr}>\n${inner}\n${indent}</div>`;
};

const elInnerToJSX = (el, indent = '          ') => {
  const hide = hideClasses(el.hideOn);
  const hc = hide ? ` className="${hide}"` : '';

  switch (el.type) {
    case 'generated-jsx': {
      const previewDocument = createGeneratedJsxPreviewDocument(
        el.componentName,
        el.jsx,
        el.componentProps,
      );
      const title = JSON.stringify(`${el.componentName || 'Generated'} component`);
      return `${indent}<iframe title={${title}} sandbox="allow-scripts" srcDoc={${JSON.stringify(previewDocument)}} style={{display:"block",width:"100%",height:"560px",border:0}} />`;
    }

    case 'button': {
      const r = roundedMap[el.rounded] || 'rounded-md';
      const p = paddingMap[el.padding] || 'px-4 py-2';
      const typographyClasses = getResponsiveTypographyClasses(el.fontSize, el.fontWeight, el.lineHeight);
      return `${indent}<button${hc} className="${p} ${r} cursor-pointer ${typographyClasses}" style={{background:'${el.bg}',color:'${el.color}'}}>\n${indent}  ${el.label}\n${indent}</button>`;
    }
    case "radio": {
      const typographyClasses = getResponsiveTypographyClasses(
        el.fontSize,
        el.fontWeight,
        el.lineHeight
      );

      return `
        <div style={{textAlign:"${el.align}"}}>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="${el.group}"
              value="${el.value}"
              ${el.checked ? "defaultChecked" : ""}
              style={{accentColor:"${el.color}"}}
            />
            <span
              className="${typographyClasses}"
              style={{color:"${el.color}"}}
            >
              ${el.label}
            </span>
          </label>
        </div>`;
    }

    case "checkbox": {
      const typographyClasses = getResponsiveTypographyClasses(
        el.fontSize,
        el.fontWeight,
        el.lineHeight
      );

      return `
        <div style={{display:"flex",justifyContent:"${el.align === "center"
          ? "center"
          : el.align === "right"
            ? "flex-end"
            : "flex-start"
        }"}}>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              ${el.checked ? "defaultChecked" : ""}
              style={{accentColor:"${el.color}"}}
            />
            <span
              className="${typographyClasses}"
              style={{color:"${el.color}"}}
            >
              ${el.label}
            </span>
          </label>
        </div>`;
    }

    case "alert": {
      const alertTitleTypography = getResponsiveTypographyClasses(el.titleFontSize || el.fontSize || { desktop: 16, tablet: 15, mobile: 14 }, el.titleFontWeight || el.fontWeight || { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, el.titleLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const alertMessageTypography = getResponsiveTypographyClasses(el.messageFontSize || el.fontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.messageFontWeight || el.fontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, el.messageLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const alertClass =
        el.variant === "success"
          ? "bg-green-50 border border-green-300 text-green-700"
          : el.variant === "warning"
            ? "bg-yellow-50 border border-yellow-300 text-yellow-700"
            : el.variant === "error"
              ? "bg-red-50 border border-red-300 text-red-700"
              : "bg-blue-50 border border-blue-300 text-blue-700";

      const closeButton = el.closable
        ? `<button onClick={(e)=>e.currentTarget.closest(".alert-box")?.remove()} className="mt-3 underline ${alertMessageTypography}">Close</button>`
        : "";

      return `<div
          role="alert"
          aria-live="assertive"
          className="${alertClass} rounded-md p-4 alert-box"
        >
        <div className="${alertTitleTypography}">${el.title}</div>
        <div className="mt-2 ${alertMessageTypography}">${el.message}</div>
        ${closeButton}
      </div>`;
    }

    case "loader": {
      let loader = "";

      if (el.loaderType === "spinner") {
        loader = `<div className="rounded-full border-4 border-gray-200 animate-spin ${el.size === "sm"
            ? "h-6 w-6"
            : el.size === "lg"
              ? "h-12 w-12"
              : "h-8 w-8"
          }" style={{borderTopColor:"${el.color}",animationDuration:"${el.speed}s"}}></div>`;
      } else if (el.loaderType === "dots") {
        loader = `<div className="flex gap-2">${[0, 1, 2].map(i => `<span className="${el.size === "sm"
            ? "w-2 h-2"
            : el.size === "lg"
              ? "w-4 h-4"
              : "w-3 h-3"
          } rounded-full animate-bounce" style={{backgroundColor:"${el.color}",animationDelay:"${i * 0.15}s",animationDuration:"${el.speed}s"}}></span>`).join("")}</div>`;
      } else if (el.loaderType === "pulse") {
        loader = `<div className="${el.size === "sm"
            ? "w-6 h-6"
            : el.size === "lg"
              ? "w-12 h-12"
              : "w-8 h-8"
          } rounded-full animate-pulse" style={{backgroundColor:"${el.color}",animationDuration:"${el.speed}s"}}></div>`;
      } else if (el.loaderType === "bars") {
        loader = `<div className="flex items-end gap-1">${[0, 1, 2, 3].map(i => `<span className="${el.size === "sm"
            ? "w-1 h-5"
            : el.size === "lg"
              ? "w-2 h-10"
              : "w-1.5 h-7"
          } animate-pulse rounded-sm" style={{backgroundColor:"${el.color}",animationDelay:"${i * 0.15}s",animationDuration:"${el.speed}s"}}></span>`).join("")}</div>`;
      }

      return `<div className="flex flex-col items-center justify-center gap-3">${loader}${el.showLabel
          ? `<span className="text-sm" style={{color:"${el.color}"}}>${el.label || "Loading..."}</span>`
          : ""
        }</div>`;
    }

    case "toggle": {
      const typographyClasses = getResponsiveTypographyClasses(
        el.fontSize,
        el.fontWeight,
        el.lineHeight
      );
      return `${indent}{(() => {
        ${indent}  const [enabled, setEnabled] = React.useState(${el.checked ? "true" : "false"});
        ${indent}  return (
        ${indent}    <div
        ${indent}      style={{
        ${indent}        display:"flex",
        ${indent}        justifyContent:"${el.align === "center" ? "center" : el.align === "right" ? "flex-end" : "flex-start"}"
        ${indent}      }}
        ${indent}    >
        ${indent}      <div className="flex items-center gap-2">
        ${indent}        <button
        ${indent}          type="button"
        ${indent}          role="switch"
        ${indent}          aria-checked={enabled}
        ${indent}          aria-label="${el.label}"
        ${indent}          onClick={() => setEnabled((value) => !value)}
        ${indent}          style={{
        ${indent}            width:"44px",
        ${indent}            height:"24px",
        ${indent}            borderRadius:"999px",
        ${indent}            border:"none",
        ${indent}            cursor:"pointer",
        ${indent}            background: enabled ? "${el.color}" : "#d1d5db",
        ${indent}            position:"relative",
        ${indent}            transition:"background .2s"
        ${indent}          }}
        ${indent}        >
        ${indent}          <span
        ${indent}            aria-hidden="true"
        ${indent}            style={{
        ${indent}              position:"absolute",
        ${indent}              top:"2px",
        ${indent}              left: enabled ? "22px" : "2px",
        ${indent}              width:"20px",
        ${indent}              height:"20px",
        ${indent}              borderRadius:"50%",
        ${indent}              background:"#fff",
        ${indent}              transition:"left .2s"
        ${indent}            }}
        ${indent}          />
        ${indent}        </button>
        ${indent}        <span
        ${indent}          className="${typographyClasses}"
        ${indent}          style={{
        ${indent}            color:"${el.labelColor || "#000"}"
        ${indent}          }}
        ${indent}        >
        ${indent}          ${el.label}
        ${indent}        </span>
        ${indent}      </div>
        ${indent}    </div>
        ${indent}  );
      ${indent}})()}`;
    }

    case 'text': {
      const typographyClasses = getResponsiveTypographyClasses(el.fontSize, el.fontWeight, el.lineHeight);
      return `${indent}<p${hc} className="${alignMap[el.align] || 'text-left'} ${typographyClasses}" style={{color:'${el.color}'}}>
      ${indent}  ${el.label}
      ${indent}</p>`;
    }
    case 'heading': {
      const typographyClasses = getResponsiveTypographyClasses(el.fontSize, el.fontWeight, el.lineHeight);
      return `${indent}<h2${hc} className="${alignMap[el.align] || 'text-left'} ${typographyClasses}" style={{color:'${el.color}'}}>
      ${indent}  ${el.label}
      ${indent}</h2>`;
    }

    case 'input': {
      const typographyClasses = getResponsiveTypographyClasses(el.fontSize || { desktop: 12, tablet: 11, mobile: 10 }, el.fontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, el.lineHeight || { desktop: 1.2, tablet: 1.3, mobile: 1.4 });
      return `${indent}<div${hc} className="flex flex-col gap-1">\n${indent}  <label className="${typographyClasses} text-gray-700">${el.label}</label>\n${indent}  <input type="${el.type}" placeholder="${el.placeholder}" className="border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />\n${indent}</div>`;
    }
    case 'image': {
      const animationStyle = getComponentAnimationStyle(el);
      if (Object.keys(animationStyle).length > 0) _needsAnimationCss = true;
      const style = {
        width: `${el.width || 100}%`,
        height: el.height ? `${el.height}px` : 'auto',
        objectFit: el.objectFit || 'cover',
        ...animationStyle,
      };
      return `${indent}<img${hc} src={${JSON.stringify(el.src || '')}} alt={${JSON.stringify(el.alt || '')}} className="${roundedMap[el.rounded] || 'rounded-md'}" style={${JSON.stringify(style)}} />`;
    }
    case 'image-text': {
      const animationStyle = getComponentAnimationStyle(el);
      if (Object.keys(animationStyle).length > 0) _needsAnimationCss = true;
      const imagePosition = el.imagePosition === 'right';
      return `${indent}<section${hc} className="flex w-full flex-col overflow-hidden rounded-xl ${imagePosition ? 'md:flex-row-reverse' : 'md:flex-row'}" style={{backgroundColor:${JSON.stringify(el.bg || 'var(--theme-surface, #ffffff)')},color:${JSON.stringify(el.color || 'var(--theme-text, #0f172a)')},...${JSON.stringify(animationStyle)}}}>
${indent}  <img src={${JSON.stringify(el.src || '')}} alt={${JSON.stringify(el.alt || '')}} className="h-56 w-full object-${el.objectFit || 'cover'} md:h-auto md:w-2/5" />
${indent}  <div className="flex flex-1 flex-col justify-center gap-4 p-6 md:p-10">
${indent}    <h2 className="m-0 text-2xl font-bold leading-tight md:text-3xl">{${JSON.stringify(el.title || '')}}</h2>
${indent}    <p className="m-0 whitespace-pre-line leading-relaxed opacity-80">{${JSON.stringify(el.text || '')}}</p>
${indent}  </div>
${indent}</section>`;
    }
    case 'carousel':
      return carouselToJSX(el, indent, hc ? hide : '');
    case 'card': {
      const imgJSX = el.image ? `${indent}  <img src="${el.image}" alt="${el.imageAlt || ''}" className="w-full h-40 object-cover" />\n` : '';
      const ctaJSX = el.ctaLabel ? `${indent}    <button className="mt-3 self-start px-4 py-2 rounded-md ${getResponsiveTypographyClasses(el.ctaFontSize, el.ctaFontWeight, el.ctaLineHeight)}" style={{background:'${el.ctaBg}',color:'${el.ctaColor}'}}>${el.ctaLabel}</button>\n` : '';
      const cardInner = `${indent}<div${hc} className="border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col" style={{background:'${el.bg}'}}>\n${imgJSX}${indent}  <div className="p-4 flex flex-col gap-1">\n${indent}    <p className="${getResponsiveTypographyClasses(el.titleFontSize, el.titleFontWeight, el.titleLineHeight)}" style={{ color:'${el.titleColor || "#111827"}' }} > ${el.title} </p>\n${indent}    <p className="${getResponsiveTypographyClasses(el.subtitleFontSize, el.subtitleFontWeight, el.subtitleLineHeight)}" style={{ color:'${el.subtitleColor || "#6B7280"}' }} > ${el.subtitle} </p>\n${ctaJSX}${indent}  </div>\n${indent}</div>`;
      // If a link URL is set, wrap the whole card in an anchor tag.
      return cardInner;
    }
    case 'badge': {
      const badgeTypography = getResponsiveTypographyClasses(el.fontSize || { desktop: 12, tablet: 11, mobile: 10 }, el.fontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      return `${indent}<span${hc} className="absolute top-2 left-2 z-20 px-3 py-1 rounded-full ${badgeTypography}" style={{background:'${el.bg}',color:'${el.color}'}}> ${el.label} </span>`;
    }
    case 'divider':
      return `${indent}<hr${hc} className="w-full" style={{borderColor:'${el.color}',borderTopWidth:${el.thickness}}} />`;

    case 'modal': {
      const modalbuttonBg =
        el.modalButtonType === 'button'
          ? `style={{background:'${el.modalButtonBg}',color:'${el.modalButtonColor}'}}`
          : `style={{color:'${el.modalButtonColor}'}}`;

      const triggerTypography = getResponsiveTypographyClasses(el.modalButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.modalButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, el.modalButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const triggerClass =
        el.modalButtonType === 'button'
          ? `px-4 py-2 rounded-md ${triggerTypography}`
          : `${triggerTypography} underline`;

      const modalContent =
        el.rows && el.rows.length
          ? rowsToJSX(el.rows, indent + '      ')
          : `${indent}      <p className="text-gray-600">Modal content goes here</p>`;

      return `${indent}{(() => {
        ${indent}  const [modalOpen, setModalOpen] = React.useState(false);
        ${indent}  const openButtonRef = React.useRef(null);
        ${indent}  const closeButtonRef = React.useRef(null);
        ${indent}  const modalRef = React.useRef(null);

        ${indent}  React.useEffect(() => {
        ${indent}    if (!modalOpen) return;

        ${indent}    closeButtonRef.current?.focus();

        ${indent}    const handleKeyDown = (event) => {
        ${indent}      if (event.key === 'Escape') {
        ${indent}        setModalOpen(false);
        ${indent}        openButtonRef.current?.focus();
        ${indent}      }
        ${indent}    };

        ${indent}    window.addEventListener('keydown', handleKeyDown);

        ${indent}    return () => {
        ${indent}      window.removeEventListener('keydown', handleKeyDown);
        ${indent}    };
        ${indent}  }, [modalOpen]);

        ${indent}  React.useEffect(() => {
        ${indent}    if (!modalOpen) return;

        ${indent}    const modal = modalRef.current;
        ${indent}    if (!modal) return;

        ${indent}    const handleTabKey = (event) => {
        ${indent}      if (event.key !== 'Tab') return;

        ${indent}      const focusableElements = modal.querySelectorAll(
        ${indent}        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ${indent}      );

        ${indent}      if (!focusableElements.length) return;

        ${indent}      const firstElement = focusableElements[0];
        ${indent}      const lastElement = focusableElements[focusableElements.length - 1];

        ${indent}      if (event.shiftKey && document.activeElement === firstElement) {
        ${indent}        event.preventDefault();
        ${indent}        lastElement.focus();
        ${indent}      } else if (!event.shiftKey && document.activeElement === lastElement) {
        ${indent}        event.preventDefault();
        ${indent}        firstElement.focus();
        ${indent}      }
        ${indent}    };

        ${indent}    modal.addEventListener('keydown', handleTabKey);

        ${indent}    return () => {
        ${indent}      modal.removeEventListener('keydown', handleTabKey);
        ${indent}    };
        ${indent}  }, [modalOpen]);

        ${indent}  return (
        ${indent}    <div${hc}>
        ${indent}      <button
        ${indent}        type="button"
        ${indent}        ref={openButtonRef}
        ${indent}        onClick={() => setModalOpen(true)}
        ${indent}        aria-haspopup="dialog"
        ${indent}        className="${triggerClass}"
        ${indent}        ${modalbuttonBg}
        ${indent}      >
        ${indent}        ${el.modalButtonLabel}
        ${indent}      </button>

        ${indent}      {modalOpen && (
        ${indent}        <div
        ${indent}          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 rounded-lg"
        ${indent}          onClick={() => {
        ${indent}            setModalOpen(false);
        ${indent}            openButtonRef.current?.focus();
        ${indent}          }}
        ${indent}        >
        ${indent}          <div
        ${indent}            ref={modalRef}
        ${indent}            role="dialog"
        ${indent}            aria-modal="true"
        ${indent}            aria-labelledby="modal-title"
        ${indent}            className="bg-white rounded-lg shadow-xl p-6 relative max-h-[80vh] overflow-y-auto"
        ${indent}            style={{width:'${el.modalContentWidth || '500px'}', background:'${el.modalContentBg || '#ffffff'}'}}
        ${indent}            onClick={(event) => event.stopPropagation()}
        ${indent}          >
        ${indent}            <button
        ${indent}              type="button"
        ${indent}              ref={closeButtonRef}
        ${indent}              onClick={() => {
        ${indent}                setModalOpen(false);
        ${indent}                openButtonRef.current?.focus();
        ${indent}              }}
        ${indent}              aria-label="Close modal"
        ${indent}              className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 text-xl"
        ${indent}              style={{background:'none',border:'none',cursor:'pointer'}}
        ${indent}            >
        ${indent}              ×
        ${indent}            </button>

        ${indent}            <h2
        ${indent}              id="modal-title"
        ${indent}              className="${getResponsiveTypographyClasses({ fontSize: el.modalTitleFontSize || { desktop: 18, tablet: 16, mobile: 14 }, fontWeight: el.modalTitleFontWeight || { desktop: '600', tablet: '600', mobile: '600' }, lineHeight: el.modalTitleLineHeight || { desktop: 1.2, tablet: 1.3, mobile: 1.4 } }, 'mobile')} mb-4 pr-6"
        ${indent}            >
        ${indent}              ${el.modalContentTitle || 'Modal'}
        ${indent}            </h2>

        ${indent}            <div className="flex flex-col gap-4">
        ${modalContent}
        ${indent}            </div>
        ${indent}          </div>
        ${indent}        </div>
        ${indent}      )}
        ${indent}    </div>
        ${indent}  );
        ${indent}})()
      }`;
    }

    case 'popover': {
      const position = el.popoverContentPosition || "bottom";
      const buttonTypography = getResponsiveTypographyClasses(el.popoverButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.popoverButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, el.popoverButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const titleTypography = getResponsiveTypographyClasses(el.popoverTitleFontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.popoverTitleFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, el.popoverTitleLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const bodyTypography = getResponsiveTypographyClasses(el.popoverTextFontSize || { desktop: 12, tablet: 11, mobile: 10 }, el.popoverTextFontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, el.popoverTextLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });

      const positionClasses = {
        top: "bottom-full mb-3 left-1/2 -translate-x-1/2",
        bottom: "top-full mt-3 left-1/2 -translate-x-1/2",
        left: "right-full mr-3 top-1/2 -translate-y-1/2",
        right: "left-full ml-3 top-1/2 -translate-y-1/2"
      };

      const arrowClasses = {
        top: "top-full left-1/2 -translate-x-1/2 border-l-8 border-r-8 border-t-8 border-transparent",
        bottom: "bottom-full left-1/2 -translate-x-1/2 border-l-8 border-r-8 border-b-8 border-transparent",
        left: "left-full top-1/2 -translate-y-1/2 border-t-8 border-b-8 border-l-8 border-transparent",
        right: "right-full top-1/2 -translate-y-1/2 border-t-8 border-b-8 border-r-8 border-transparent"
      };

      const popoverId = `popover-${Math.random().toString(36).slice(2, 8)}`;

      return `${indent}{(() => {
    ${indent} const [open, setOpen] = React.useState(false);
    ${indent} const buttonRef = React.useRef(null);
    ${indent} const popoverRef = React.useRef(null);

    ${indent} React.useEffect(() => {
    ${indent}   if (!open) return;

    ${indent}   const handleKeyDown = (event) => {
    ${indent}     if (event.key === 'Escape') {
    ${indent}       setOpen(false);
    ${indent}       buttonRef.current?.focus();
    ${indent}     }
    ${indent}   };

    ${indent}   const handleOutsideClick = (event) => {
    ${indent}     if (
    ${indent}       popoverRef.current &&
    ${indent}       !popoverRef.current.contains(event.target) &&
    ${indent}       buttonRef.current &&
    ${indent}       !buttonRef.current.contains(event.target)
    ${indent}     ) {
    ${indent}       setOpen(false);
    ${indent}     }
    ${indent}   };

    ${indent}   window.addEventListener('keydown', handleKeyDown);
    ${indent}   document.addEventListener('mousedown', handleOutsideClick);


    ${indent}   return () => {
    ${indent}     window.removeEventListener('keydown', handleKeyDown);
    ${indent}     document.removeEventListener('mousedown', handleOutsideClick);
    ${indent}   };
    ${indent} }, [open]);

    ${indent} return (
    ${indent} <div className="relative inline-block w-max text-left">

    ${indent}   <button
    ${indent}     ref={buttonRef}
    ${indent}     type="button"
    ${indent}     onClick={() => setOpen(!open)}
    ${indent}     aria-expanded={open}
    ${indent}     aria-controls="${popoverId}"
    ${indent}     className="px-4 py-2 rounded-md ${buttonTypography}"
    ${indent}     style={{
    ${indent}       background:'${el.popoverButtonBg}',
    ${indent}       color:'${el.popoverButtonColor}'
    ${indent}     }}
    ${indent}   >
    ${indent}     ${el.popoverButtonLabel}
    ${indent}   </button>

    ${indent}   {open && (
    ${indent}     <div
    ${indent}       ref={popoverRef}
    ${indent}       id="${popoverId}"
    ${indent}       role="dialog"
    ${indent}       aria-labelledby="${popoverId}-title"
    ${indent}       className="absolute z-50 rounded-lg shadow-lg p-4 ${positionClasses[position]}"
    ${indent}       style={{
    ${indent}         width:'${el.popoverContentWidth || "280px"}',
    ${indent}         background:'${el.popoverContentBg}',
    ${indent}         color:'${el.popoverContentColor}'
    ${indent}       }}
    ${indent}     >

    ${indent}       <div
    ${indent}         className="absolute w-0 h-0 ${arrowClasses[position]}"
    ${indent}         aria-hidden="true"
    ${indent}         style={{
    ${indent}           borderColor:'transparent',
    ${indent}           ${position === "top" ? "borderTopColor:'" + el.popoverContentBg + "'" : ""}
    ${indent}           ${position === "bottom" ? "borderBottomColor:'" + el.popoverContentBg + "'" : ""}
    ${indent}           ${position === "left" ? "borderLeftColor:'" + el.popoverContentBg + "'" : ""}
    ${indent}           ${position === "right" ? "borderRightColor:'" + el.popoverContentBg + "'" : ""}
    ${indent}         }}
    ${indent}       ></div>

    ${indent}       <h3
    ${indent}         id="${popoverId}-title"
    ${indent}         className="mb-2 ${titleTypography}"
    ${indent}       >
    ${indent}         ${el.popoverContentTitle}
    ${indent}       </h3>

    ${indent}       <p
    ${indent}        className="${bodyTypography}"
    ${indent}       >
    ${indent}       ${el.popoverContentText}
    ${indent}       </p>

    ${indent}     </div>
    ${indent}   )}

    ${indent} </div>
    ${indent} );
    ${indent}})()
  }`;
    }

    case 'navbar': {
      const navLinkNames = (el.links || '').split(',').map((l) => l.trim()).filter(Boolean);
      let submenus = {};
      try {
        submenus = el.submenus ? JSON.parse(el.submenus) : {};
      } catch {
        // Invalid submenu JSON falls back to no submenus.
      }
      const logoAlign = el.logoAlign || 'left';
      const navTypography = getResponsiveTypographyClasses(el.fontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.fontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });

      const logoJSX = `<div className="flex items-center gap-2 shrink-0">${el.logoUrl ? `<img src="${el.logoUrl}" alt="logo" className="h-7 w-auto object-contain" />` : ''}${el.brand ? `<span className="font-bold whitespace-nowrap ${navTypography}">${el.brand}</span>` : ''}</div>`;

      const linkUrls = el.linkUrls && typeof el.linkUrls === 'object' ? el.linkUrls : {};
      const getHref = (label) => {
        if (typeof linkUrls[label] === 'string' && linkUrls[label].trim()) {
          return escapeAttr(linkUrls[label].trim());
        }
        const slug = label.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return slug ? `/${slug}` : '#';
      };

      // Desktop inline links (hover submenus) — visible md and up only.
      const desktopLinkItems = navLinkNames.map((l) => {
        const href = getHref(l);
        const hasSub = submenus[l] && submenus[l].length > 0;
        if (hasSub) {
          const subs = submenus[l].split(',').map(s => s.trim());
          const subJSX = subs.map(s => `${indent}          <a href="${getHref(s)}" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">${s}</a>`).join('\n');
          return `${indent}      <div className="relative group">\n${indent}        <a href="${href}" className="flex items-center gap-1 px-2 py-1 rounded hover:bg-black/5 ${navTypography}">${l} &#8964;</a>\n${indent}        <div className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-100 py-1 hidden group-hover:block min-w-[160px] z-50">\n${subJSX}\n${indent}        </div>\n${indent}      </div>`;
        }
        return `${indent}      <a href="${href}" className="px-2 py-1 rounded hover:bg-black/5 ${navTypography} whitespace-nowrap">${l}</a>`;
      }).join('\n');

      // Mobile accordion links — submenus expand inline on click (no hover on touch).
      const mobileLinkItems = navLinkNames.map((l) => {
        const href = getHref(l);
        const hasSub = submenus[l] && submenus[l].length > 0;
        if (hasSub) {
          const subs = submenus[l].split(',').map(s => s.trim());
          const subJSX = subs.map(s => `${indent}            <a href="${getHref(s)}" className="block px-2 py-1.5 text-xs text-gray-600">${s}</a>`).join('\n');
          const slug = l.replace(/[^a-zA-Z0-9]/g, '');
          return `${indent}        <div>\n${indent}          <button onClick={() => setOpenMenu(openMenu === '${slug}' ? null : '${slug}')} className="w-full flex items-center justify-between px-2 py-2 rounded hover:bg-black/5 text-left ${navTypography}">\n${indent}            ${l}\n${indent}            <span className={\`transition-transform \${openMenu === '${slug}' ? 'rotate-180' : ''}\`}>&#8964;</span>\n${indent}          </button>\n${indent}          {openMenu === '${slug}' && (\n${indent}            <div className="flex flex-col pl-4 pb-1">\n${subJSX}\n${indent}            </div>\n${indent}          )}\n${indent}        </div>`;
        }
        return `${indent}        <a href="${href}" className="px-2 py-2 rounded hover:bg-black/5 ${navTypography} block">${l}</a>`;
      }).join('\n');

      const justifyClass = logoAlign === 'right' ? 'justify-between flex-row-reverse' : 'justify-between';

      // Self-contained sub-component: owns its own mobile-menu open state so
      // multiple navbars in one export don't share toggle state.
      const compName = nextNavbarName();
      const componentDef = `function ${compName}() {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openMenu, setOpenMenu] = React.useState(null);
  return (
    <header className="compify-header w-full rounded-lg overflow-hidden" style={{background:'${el.bg}',color:'${el.color}'}}>
      {/* Desktop nav — hidden below md */}
      <div className="hidden md:grid md:grid-cols-3 items-center px-4 py-3${el.shadow ? ' shadow-md' : ''}">
        <div className="flex items-center justify-start">${logoAlign === 'right' ? `<div className="flex items-center gap-1 text-sm font-medium">\n${desktopLinkItems}\n      </div>` : logoJSX}</div>
        <div className="flex items-center justify-center">${logoAlign === 'center' ? logoJSX : ''}</div>
        <div className="flex items-center justify-end">${logoAlign === 'right' ? logoJSX : `<div className="flex items-center gap-1 text-sm font-medium">\n${desktopLinkItems}\n      </div>`}</div>
      </div>
      {/* Mobile / tablet nav — hamburger toggle, hidden md and up */}
      <div className="md:hidden">
        <div className="flex items-center ${justifyClass} px-4 py-3${el.shadow ? ' shadow-md' : ''}">
          ${logoJSX}
          <button onClick={() => setMobileOpen(o => !o)} className="p-1 rounded hover:bg-black/5" aria-label="Toggle menu">
            {mobileOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
            )}
          </button>
        </div>
        {mobileOpen && (
          <div className="border-t border-black/5 bg-white/95 flex flex-col gap-0.5 px-3 pb-2">
${mobileLinkItems}
          </div>
        )}
      </div>
    </header>
  );
}`;
      registerHelperComponent(compName, componentDef);
      return `${indent}<${compName} />`;
    }

    case 'footer':
      return footerToJSX(el, indent, hide);

    case 'hero': {
      const alignCls = el.align === 'right' ? 'items-end text-right' : el.align === 'center' ? 'items-center text-center' : 'items-start text-left';
      const Tag = ['h1', 'h2', 'h3', 'h4'].includes(el.titleTag) ? el.titleTag : 'h1';
      const hasBgImage = el.bgImageDesktop || el.bgImageTablet || el.bgImageMobile;

      const heightStyleStr =
        el.heightMode === 'fixed' ? `minHeight:${el.minHeight || 400}` :
          el.heightMode === 'viewport' ? `minHeight:'${el.viewportHeight || 60}vh'` :
            '';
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

      const pyClass = `py-${verticalPadding.mobile} md:py-${verticalPadding.tablet} lg:py-${verticalPadding.desktop}`;

      const pxClass = `px-${horizontalPadding.mobile} md:px-${horizontalPadding.tablet} lg:px-${horizontalPadding.desktop}`;

      // Background: use a real <picture>-style approach via CSS custom
      // properties + media queries so desktop/tablet/mobile each get their
      // own image. We emit a <style> block scoped with a unique class.
      const heroClass = `hero-bg-${Math.random().toString(36).slice(2, 8)}`;
      let bgCss = '';
      if (hasBgImage) {
        const overlay = el.bgOverlay ?? 0.3;
        const desktopImg = el.bgImageDesktop || el.bgImageTablet || el.bgImageMobile;
        const tabletImg = el.bgImageTablet || desktopImg;
        const mobileImg = el.bgImageMobile || tabletImg;
        bgCss = `
      /* Responsive hero background — ${heroClass} */
      .${heroClass} {
        background-image: linear-gradient(rgba(0,0,0,${overlay}), rgba(0,0,0,${overlay})), url('${desktopImg}');
        background-size: cover;
        background-position: center;
      }
      @media (max-width: 1024px) {
        .${heroClass} {
          background-image: linear-gradient(rgba(0,0,0,${overlay}), rgba(0,0,0,${overlay})), url('${tabletImg}');
        }
      }
      @media (max-width: 640px) {
        .${heroClass} {
          background-image: linear-gradient(rgba(0,0,0,${overlay}), rgba(0,0,0,${overlay})), url('${mobileImg}');
        }
      }`;
      }

      const textColorWhenBg = hasBgImage ? '#ffffff' : undefined;
      const titleTypography = getResponsiveTypographyClasses(el.titleSize, el.titleWeight, el.titleLineHeight);
      const subtitleTypography = getResponsiveTypographyClasses(el.subtitleSize, el.subtitleFontWeight, el.subtitleLineHeight);
      const ctaTypography = getResponsiveTypographyClasses(el.ctaSize, el.ctaFontWeight, el.ctaLineHeight);
      const heroDiv = `${indent}<div${hc} className="w-full rounded-xl ${pxClass} ${pyClass} flex flex-col gap-4 justify-center ${alignCls}${hasBgImage ? ' ' + heroClass : ''}" style={{${hasBgImage ? '' : `background:'${el.bg}',`}${heightStyleStr ? heightStyleStr + ',' : ''}}}>\n${indent}  <${Tag} className="${titleTypography}" style={{color:'${el.titleColor || textColorWhenBg || '#111827'}',margin:0}}>${el.title}</${Tag}>\n${indent}  <p className="${subtitleTypography}" style={{color:'${el.subtitleColor || textColorWhenBg || '#6b7280'}',margin:0,maxWidth:560}}>${el.subtitle}</p>\n${indent}  <button className="mt-1 ${roundedMap[el.ctaRounded] || 'rounded-md'} ${ctaTypography}" style={{background:'${el.ctaBg || '#3b82f6'}',color:'${el.ctaColor || '#ffffff'}',padding:'10px 24px',border:'none'}}>${el.ctaLabel}</button>\n${indent}</div>`;

      return hasBgImage ? `${indent}<style>{\`${bgCss}\`}</style>\n${heroDiv}` : heroDiv;
    }

    case 'formgroup': {
      const fields = normalizeFormFields(el.fields);
      const titleTypography = getResponsiveTypographyClasses(el.titleFontSize || { desktop: 18, tablet: 16, mobile: 14 }, el.titleFontWeight || { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, el.titleLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const labelTypography = getResponsiveTypographyClasses(el.labelFontSize || { desktop: 12, tablet: 11, mobile: 10 }, el.labelFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, el.labelLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const checkboxTypography = getResponsiveTypographyClasses(el.checkboxFontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.checkboxFontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, el.checkboxLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const buttonTypography = getResponsiveTypographyClasses(el.buttonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, el.buttonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, el.buttonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 });
      const fieldsJSX = fields.map((field, index) => formFieldToJSX(field, `${indent}  `, index, { label: labelTypography, checkbox: checkboxTypography })).join('\n');
      return `${indent}<form${hc} className="w-full rounded-xl border border-gray-200 p-4 flex flex-col gap-3 bg-white text-left">\n${indent}  <p className="${titleTypography} text-gray-900">${el.title}</p>\n${fieldsJSX}\n${indent}  <button type="submit" className="mt-1 px-4 py-2 rounded-md ${buttonTypography} bg-blue-600 text-white self-start">${el.buttonLabel}</button>\n${indent}</form>`;
    }

    case 'container': {
      const inner = rowsToJSX(el.rows || [], indent + '  ');
      return `${indent}<div${hc} className="w-full">\n${inner || `${indent}  {/* empty nested layout */}`}\n${indent}</div>`;
    }

    default:
      return `${indent}{/* unknown element: ${el.type} */}`;
  }
};

const flexRatioToClass = (flex) => {
  const map = { 1: 'flex-1', 2: 'flex-[2]', 3: 'flex-[3]', 4: 'flex-[4]' };
  return map[flex] || 'flex-1';
};

const rowsToJSX = (rows, indent = '      ') => {
  if (!rows.length) return '';
  return rows.map((row) => {
    const gap = row.gap || {
      desktop: 4,
      tablet: 3,
      mobile: 2,
    };

    const gapClass = `gap-${gap.mobile} md:gap-${gap.tablet} lg:gap-${gap.desktop}`;
    const stackClass = row.stackOnMobile ? 'flex-col md:flex-row' : 'flex-row';
    // const pyClass = `py-${row.paddingY || 2}`;
    const verticalPadding = row.verticalPadding || {
      desktop: row.paddingY || 2,
      tablet: row.paddingY || 2,
      mobile: row.paddingY || 2,
    };

    const horizontalPadding = row.horizontalPadding || {
      desktop: 4,
      tablet: 3,
      mobile: 2,
    };

    // const pxClass = `px-${horizontalPadding.mobile} md:px-${horizontalPadding.tablet} lg:px-${horizontalPadding.desktop}`;

    const pyClass = `py-${verticalPadding.mobile} md:py-${verticalPadding.tablet} lg:py-${verticalPadding.desktop}`;
    const pxClass = `px-${horizontalPadding.mobile} md:px-${horizontalPadding.tablet} lg:px-${horizontalPadding.desktop}`;
    const colsCode = row.cols.map((col) => {

      const flexClass = flexRatioToClass(col.flex);
      const badges = col.elements.filter(el => el.type === 'badge');
      const others = col.elements.filter(el => el.type !== 'badge');

      const badgeCode = badges
        .map(el => elToJSX(el, indent + '      '))
        .join('\n');

      const otherCode = others
        .map(el => elToJSX(el, indent + '      '))
        .join('\n');

      return `${indent}  <div className="${flexClass} relative flex flex-col gap-3">

      ${badgeCode}

      ${otherCode || `${indent}    {/* empty column */}`}

      ${indent}  </div>`;
    }).join('\n');

    let rowAdvAttrs = '';
    if (hasAdvancedStyle(row.advancedStyle)) {
      const advStyle = resolveAdvancedStyleObject(row.advancedStyle, 'desktop');
      const advAttrs = getAdvancedAttributes(row.advancedStyle, `row-${row.id}`);
      const css = [
        getAdvancedCssRules(row.advancedStyle, `#${advAttrs.id}`),
        getResponsiveBoxCssRules(row.advancedStyle, `#${advAttrs.id}`),
      ].filter(Boolean).join('\n');
      if (css) _advancedCssRules.push(css);
      const idAttr = advAttrs.id ? ` id="${advAttrs.id}"` : '';
      const styleAttr = Object.keys(advStyle).length > 0 ? ` style={${JSON.stringify(advStyle)}}` : '';
      rowAdvAttrs = `${idAttr}${styleAttr}`;
    }
    const rowExtraCls = hasAdvancedStyle(row.advancedStyle) ? getAdvancedAttributes(row.advancedStyle).className : '';
    const rowCls = `flex ${stackClass} ${gapClass} ${pxClass} ${pyClass}${rowExtraCls ? ` ${rowExtraCls}` : ''}`;

    return `${indent}{/* Row */}\n${indent}<div${rowAdvAttrs} className="${rowCls}">\n${colsCode}\n${indent}</div>`;
  }).join('\n\n');
};

export const generateJSX = (rows, componentName = 'MyComponent', globalFont = "'Inter', sans-serif") => {
  resetHelperRegistry();

  if (!rows.length) return `// Canvas is empty — drag rows and elements to get started.`;

  const safeName = (componentName || 'MyComponent').replace(/[^a-zA-Z0-9]/g, '') || 'MyComponent';
  const rowsCode = rowsToJSX(rows, '      ');

  const helpersCode = _helperComponents.length > 0
    ? '\n' + _helperComponents.join('\n\n') + '\n'
    : '';
  const advancedStyleBlock = _advancedCssRules.length > 0
    ? `      <style>{\`\n${_advancedCssRules.join('\n\n').replace(/`/g, '\\`')}\n      \`}</style>\n`
    : '';
  const animationStyleBlock = _needsAnimationCss
    ? `      <style>{\`${COMPONENT_ANIMATION_CSS.replace(/`/g, '\\`')}\`}</style>\n`
    : '';

  return `import React from 'react';

/**
 * Generated by Component Builder
 * Tailwind CSS classes used — make sure Tailwind is configured in your project.
 */${helpersCode}
export default function ${safeName}() {
  return (
    <div className="compify-root w-full max-w-5xl mx-auto px-4" style={{ fontFamily: "${globalFont}" }}>
${advancedStyleBlock}${animationStyleBlock}${rowsCode}
    </div>
  );
}
`;
};
