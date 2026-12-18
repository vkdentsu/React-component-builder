import { useEffect, useRef, useState } from 'react';
import RowsCanvas from './RowsCanvas';
import useBuilderStore from '../store/builderStore';
import { getResponsiveTypographyClassName, getResponsiveTypographyClasses, getResponsiveTypographyStyles } from '../utils/responsiveTypography';
import { resolveColor, resolveRadius } from '../utils/themeDefaults';
import { ChevronDown, ChevronLeft, ChevronRight, Menu, X, Lock, Mail, User, Eye, EyeOff, Type, Phone } from 'lucide-react';
import { getFooterColors, getFooterNavigationGroups, normalizeFooterHref, parseFooterSocialLinks } from '../utils/footerUtils';
import GeneratedJsxPreview from './GeneratedJsxPreview';
import { COMPONENT_ANIMATION_CSS, getComponentAnimationStyle } from '../utils/componentAnimations';

const roundedCls = { none: '', sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', full: 'rounded-full' };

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
        validationRegex: field?.validationRegex || '',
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

const renderInputIcon = (iconName) => {
  switch (iconName) {
    case 'mail': return <Mail size={14} />;
    case 'lock': return <Lock size={14} />;
    case 'user': return <User size={14} />;
    case 'number': return <Phone size={14} />;
    default: return <Type size={14} />;
  }
};

const PasswordFieldPreview = ({ field, index, labelClass }) => {
  const [showPassword, setShowPassword] = useState(false);
  const label = field.label || `Field ${index + 1}`;
  const hasIcon = field.icon && field.icon !== 'none';

  return (
    <div key={`${label}-${index}`} className="flex flex-col gap-1">
      <label className={`text-xs font-medium ${labelClass || ''}`} style={{ color: 'var(--theme-text-muted, #64748b)' }}>{label}{field.required ? ' *' : ''}</label>
      <div className="relative">
        {hasIcon && (
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
            {renderInputIcon(field.icon)}
          </div>
        )}
        <input
          disabled
          type={showPassword ? 'text' : 'password'}
          placeholder={field.placeholder || `Enter ${label.toLowerCase()}`}
          pattern={field.validationRegex || undefined}
          title={field.validationRegex ? `Must match: ${field.validationRegex}` : undefined}
          style={{
            backgroundColor: 'var(--theme-bg, #ffffff)',
            borderColor: 'var(--theme-border, #cbd5e1)',
            color: 'var(--theme-text, #0f172a)',
            borderRadius: 'var(--theme-radius-sm, 4px)',
          }}
          className={`border px-3 py-2 text-sm w-full ${hasIcon ? 'pl-10' : ''} pr-10`}
        />
        <button
          disabled={true}
          type="button"
          className="
            absolute inset-y-0 right-0 flex items-center pr-3
            text-gray-400
            hover:text-gray-600
            disabled:hover:text-gray-400
            disabled:cursor-not-allowed
            disabled:pointer-events-none
          "
          onClick={() => setShowPassword((value) => !value)}
        >
          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
    </div>
  );
};

const renderFormFieldPreview = (field, index, typography = {}) => {
  const label = field.label || `Field ${index + 1}`;
  const labelClass = typography.labelClass || '';
  const checkboxClass = typography.checkboxClass || labelClass;

  switch (field.type) {
    case 'textarea':
      return (
        <div key={`${label}-${index}`} className="flex flex-col gap-1">
          <label className={`text-xs font-medium ${labelClass}`} style={{ color: 'var(--theme-text-muted, #64748b)' }}>{label}{field.required ? ' *' : ''}</label>
          <textarea disabled placeholder={field.placeholder || `Enter ${label.toLowerCase()}`}
            style={{
              backgroundColor: 'var(--theme-bg, #ffffff)',
              borderColor: 'var(--theme-border, #cbd5e1)',
              color: 'var(--theme-text, #0f172a)',
              borderRadius: 'var(--theme-radius-sm, 4px)',
            }}
            className="border px-3 py-2 text-sm w-full min-h-[72px]" />
        </div>
      );
    case 'dropdown':
      return (
        <div key={`${label}-${index}`} className="flex flex-col gap-1">
          <label className={`text-xs font-medium ${labelClass}`} style={{ color: 'var(--theme-text-muted, #64748b)' }}>{label}{field.required ? ' *' : ''}</label>
          <select disabled className="border px-3 py-2 text-sm w-full"
            style={{
              backgroundColor: 'var(--theme-bg, #ffffff)',
              borderColor: 'var(--theme-border, #cbd5e1)',
              color: 'var(--theme-text, #0f172a)',
              borderRadius: 'var(--theme-radius-sm, 4px)',
            }}>
            {((field.options || '').split(',').map((opt) => opt.trim()).filter(Boolean)).length > 0 ? (
              (field.options || '').split(',').map((opt) => opt.trim()).filter(Boolean).map((opt) => <option key={opt}>{opt}</option>)
            ) : (
              <option>Select</option>
            )}
          </select>
        </div>
      );
    case 'checkbox':
      return (
        <label key={`${label}-${index}`} className={`flex items-center gap-2 ${checkboxClass}`} style={{ color: 'var(--theme-text, #0f172a)' }}>
          <input type="checkbox" disabled className="h-4 w-4 rounded border-gray-300" style={{ accentColor: 'var(--theme-primary)' }} />
          <span>{label}{field.required ? ' *' : ''}</span>
        </label>
      );
    default: {
      const inputType = field.inputType || 'text';
      if (inputType === 'password') {
        return <PasswordFieldPreview field={field} index={index} labelClass={labelClass} />;
      }

      const hasIcon = field.icon && field.icon !== 'none';
      return (
        <div key={`${label}-${index}`} className="flex flex-col gap-1">
          <label className={`text-xs font-medium ${labelClass}`} style={{ color: 'var(--theme-text-muted, #64748b)' }}>{label}{field.required ? ' *' : ''}</label>
          <div className="relative">
            {hasIcon && (
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-gray-400">
                {renderInputIcon(field.icon)}
              </div>
            )}
            <input
              disabled
              type={inputType}
              placeholder={field.placeholder || `Enter ${label.toLowerCase()}`}
              pattern={field.validationRegex || undefined}
              title={field.validationRegex ? `Must match: ${field.validationRegex}` : undefined}
              style={{
                backgroundColor: 'var(--theme-bg, #ffffff)',
                borderColor: 'var(--theme-border, #cbd5e1)',
                color: 'var(--theme-text, #0f172a)',
                borderRadius: 'var(--theme-radius-sm, 4px)',
              }}
              className={`border px-3 py-2 text-sm w-full ${hasIcon ? 'pl-10' : ''}`}
            />
          </div>
        </div>
      );
    }
  }
};

/* ── Navbar ──────────────────────────────────────────────────────────── */
const toSlug = (value) =>
  String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function resolveNavItemsForElement(rawLinks, linkUrlsMap, publishedPages, draftPages = []) {
  const linkUrls = linkUrlsMap && typeof linkUrlsMap === 'object' ? linkUrlsMap : {};

  // In the Component Builder canvas / preview modal (where publishedPages is undefined),
  // display all configured menu items as-is.
  if (!Array.isArray(publishedPages)) {
    return rawLinks.map((label) => ({
      label,
      url: linkUrls[label] || `/${toSlug(label)}`,
      isPublishedLink: false,
    }));
  }

  const publishedSlugSet = new Set(
    publishedPages.map((p) => String(p.slug || '').toLowerCase().trim())
  );
  const draftSlugSet = new Set(
    draftPages.map((p) => String(p.slug || '').toLowerCase().trim())
  );

  const items = [];
  for (const label of rawLinks) {
    const labelLower = label.toLowerCase().trim();
    const labelSlug = toSlug(label);
    const configuredUrl = typeof linkUrls[label] === 'string' && linkUrls[label].trim()
      ? linkUrls[label].trim()
      : null;

    let targetSlug = configuredUrl
      ? configuredUrl.replace(/^\/+/, '').toLowerCase()
      : null;

    if (!targetSlug) {
      // Prefer an exact page name or slug match first, then fallback to prefix match (e.g. "About" -> "about-us")
      const isExactMatch = (p) => {
        const pName = String(p.name || '').toLowerCase().trim();
        const pSlug = String(p.slug || '').toLowerCase().trim();
        return pName === labelLower || pSlug === labelSlug || toSlug(p.name) === labelSlug;
      };
      const isPrefixMatch = (p) => {
        const pSlug = String(p.slug || '').toLowerCase().trim();
        return pSlug.startsWith(`${labelSlug}-`);
      };

      const matchedPub = publishedPages.find(isExactMatch) || publishedPages.find(isPrefixMatch);
      const matchedDraft =
        !matchedPub && (draftPages.find(isExactMatch) || draftPages.find(isPrefixMatch));

      if (matchedPub) {
        targetSlug = String(matchedPub.slug).trim();
      } else if (matchedDraft) {
        targetSlug = String(matchedDraft.slug).trim();
      } else {
        targetSlug = labelSlug;
      }
    }

    // Do not display links to Draft pages on the published website
    if (draftSlugSet.has(targetSlug.toLowerCase()) && !publishedSlugSet.has(targetSlug.toLowerCase())) {
      continue;
    }

    const normalizedConfiguredUrl = configuredUrl
      ? /^https?:\/\//i.test(configuredUrl) || configuredUrl.startsWith('#')
        ? configuredUrl
        : `/${configuredUrl.replace(/^\/+/, '')}`
      : null;

    const finalUrl = normalizedConfiguredUrl || (targetSlug ? `/${targetSlug.replace(/^\/+/, '')}` : '#');
    items.push({
      label,
      url: finalUrl,
      isPublishedLink: true,
    });
  }

  return items;
}

function NavbarPreview({ el, device, publishedPages, draftPages, onNavigatePublished }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const links = (el.links || '').split(',').map((l) => l.trim()).filter(Boolean);
  const navItems = resolveNavItemsForElement(links, el.linkUrls, publishedPages, draftPages);

  let submenus = {};
  try { 
    submenus = el.submenus ? JSON.parse(el.submenus) : {}; 
  } catch {
    // Use an empty submenu object if the JSON is invalid.
  }

  // Hamburger kicks in on tablet and mobile previews — desktop keeps the
  // full inline nav with hover submenus.
  const isCompact = device === 'mobile' || device === 'tablet';

  const logoArea = (
    <div className="flex items-center gap-2 shrink-0">
      {el.logoUrl && (
        <img src={el.logoUrl} alt="logo" className="h-7 w-auto object-contain"
          onError={(e) => { e.target.style.display = 'none'; }} />
      )}
      {el.brand && <span className={`font-bold whitespace-nowrap ${getResponsiveTypographyClasses(el, device)}`}>{el.brand}</span>}
    </div>
  );

  const resolveSubItems = (parentLabel) => {
    const rawSubItems = submenus[parentLabel]
      ? submenus[parentLabel].split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    return resolveNavItemsForElement(rawSubItems, el.linkUrls, publishedPages, draftPages);
  };

  // Rendered exactly once — never duplicated, regardless of logo alignment.
  const navLinks = (
    <div className={`flex items-center gap-1 ${getResponsiveTypographyClasses(el, device)}`}>
      {navItems.map(({ label: link, url: targetUrl, isPublishedLink }, i) => {
        const subItems = resolveSubItems(link);
        const hasSub = subItems.length > 0;
        return (
          <div key={i} className="relative">
            {isPublishedLink ? (
              <a
                href={targetUrl}
                onClick={(e) => {
                  if (onNavigatePublished && targetUrl.startsWith('/')) {
                    e.preventDefault();
                    onNavigatePublished(targetUrl);
                  }
                }}
                onMouseEnter={() => hasSub && setOpenMenu(link)}
                onMouseLeave={() => setOpenMenu(null)}
                className={`flex items-center gap-0.5 px-2 py-1 rounded hover:bg-black/5 transition-colors whitespace-nowrap no-underline ${getResponsiveTypographyClasses(el, device)}`}
                style={{ color: el.color }}
              >
                {link}
                {hasSub && <ChevronDown size={11} />}
              </a>
            ) : (
              <button
                onMouseEnter={() => hasSub && setOpenMenu(link)}
                onMouseLeave={() => setOpenMenu(null)}
                className={`flex items-center gap-0.5 px-2 py-1 rounded hover:bg-black/5 transition-colors whitespace-nowrap ${getResponsiveTypographyClasses(el, device)}`}
                style={{ color: el.color }}
              >
                {link}
                {hasSub && <ChevronDown size={11} />}
              </button>
            )}
            {hasSub && openMenu === link && (
              <div
                className="absolute top-full left-0 mt-1 bg-white rounded-lg shadow-lg border border-gray-100 py-1 z-50 min-w-[140px]"
                onMouseEnter={() => setOpenMenu(link)}
                onMouseLeave={() => setOpenMenu(null)}
              >
                {subItems.map((sub, j) => (
                  sub.isPublishedLink ? (
                    <a
                      key={j}
                      href={sub.url}
                      onClick={(e) => {
                        if (onNavigatePublished && sub.url.startsWith('/')) {
                          e.preventDefault();
                          onNavigatePublished(sub.url);
                        }
                      }}
                      className={`block px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer whitespace-nowrap no-underline ${getResponsiveTypographyClasses(el, device)}`}
                    >
                      {sub.label}
                    </a>
                  ) : (
                    <div key={j} className={`px-3 py-1.5 text-gray-700 hover:bg-gray-50 cursor-pointer whitespace-nowrap ${getResponsiveTypographyClasses(el, device)}`}>
                      {sub.label}
                    </div>
                  )
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  // Stacked accordion-style links for the mobile/tablet dropdown panel —
  // submenus expand inline instead of on hover (no hover affordance on touch).
  const mobileLinks = (
    <div className="flex flex-col gap-0.5 px-1 pb-2">
      {navItems.map(({ label: link, url: targetUrl, isPublishedLink }, i) => {
        const subItems = resolveSubItems(link);
        const hasSub = subItems.length > 0;
        const expanded = openMenu === link;
        return (
          <div key={i}>
            <button
              onClick={() => {
                if (hasSub) {
                  setOpenMenu(expanded ? null : link);
                } else if (isPublishedLink && targetUrl) {
                  setMobileMenuOpen(false);
                  if (onNavigatePublished && targetUrl.startsWith('/')) onNavigatePublished(targetUrl);
                  else window.location.href = targetUrl;
                }
              }}
              className={`w-full flex items-center justify-between px-2 py-2 rounded hover:bg-black/5 text-left ${getResponsiveTypographyClasses(el, device)}`}
              style={{ color: el.color }}
            >
              {link}
              {hasSub && <ChevronDown size={13} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />}
            </button>
            {hasSub && expanded && (
              <div className="flex flex-col pl-4 pb-1">
                {subItems.map((sub, j) => (
                  sub.isPublishedLink ? (
                    <a
                      key={j}
                      href={sub.url}
                      onClick={(e) => {
                        setMobileMenuOpen(false);
                        if (onNavigatePublished && sub.url.startsWith('/')) {
                          e.preventDefault();
                          onNavigatePublished(sub.url);
                        }
                      }}
                      className={`px-2 py-1.5 text-gray-600 no-underline ${getResponsiveTypographyClasses(el, device)}`}
                    >
                      {sub.label}
                    </a>
                  ) : (
                    <div key={j} className={`px-2 py-1.5 text-gray-600 ${getResponsiveTypographyClasses(el, device)}`}>{sub.label}</div>
                  )
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const align = el.logoAlign || 'left';

  const leftCell =
    align === 'left' ? logoArea :
    align === 'right' ? navLinks :
    null;
  const centerCell = align === 'center' ? logoArea : null;
  const rightCell = align === 'right' ? logoArea : navLinks;

  if (isCompact) {
    // Compact layout: logo on one side, hamburger toggle on the other —
    // alignment still controls which side the logo sits on.
    return (
      <div className="w-full rounded-lg overflow-hidden" style={{ background: el.bg }}>
        <div className={`flex items-center justify-between px-4 py-3 ${el.shadow ? 'shadow-md' : ''}`}>
          {align === 'right' ? (
            <>
              <button onClick={() => setMobileMenuOpen((o) => !o)} className="p-1 rounded hover:bg-black/5" style={{ color: el.color }}>
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              {logoArea}
            </>
          ) : (
            <>
              {logoArea}
              <button onClick={() => setMobileMenuOpen((o) => !o)} className="p-1 rounded hover:bg-black/5" style={{ color: el.color }}>
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          )}
        </div>
        {mobileMenuOpen && (
          <div className="border-t border-black/5 bg-white/95">
            {mobileLinks}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full grid grid-cols-3 items-center px-4 py-3 rounded-lg ${el.shadow ? 'shadow-md' : ''}`}
      style={{ background: el.bg, color: el.color }}
    >
      <div className="flex items-center justify-start">{leftCell}</div>
      <div className="flex items-center justify-center">{centerCell}</div>
      <div className="flex items-center justify-end">{rightCell}</div>
    </div>
  );
}

/* ── Footer ──────────────────────────────────────────────────────────── */
function FooterPreview({ el, device }) {
  const layout = el.layout || 'simple';
  const isColumns = layout === 'columns';
  const groups = getFooterNavigationGroups(el);
  const socialLinks = parseFooterSocialLinks(el.socialLinks);
  const columnCount = Math.max(1, Math.min(Number(el.linkColumns) || 3, 4, groups.length || 1));
  const padding = { sm: 24, md: 40, lg: 56 }[el.padding] || 24;
  const alignment = layout === 'centered' ? 'center' :
    ['left', 'center', 'right'].includes(el.textAlign) ? el.textAlign : 'left';
  const contactEmail = String(el.contactEmail || '').trim();
  const contactPhone = String(el.contactPhone || '').trim();
  const contactEmailHref = contactEmail ? normalizeFooterHref(`mailto:${contactEmail}`) : null;
  const contactPhoneHref = contactPhone ? normalizeFooterHref(`tel:${contactPhone}`) : null;
  const alignmentClass = alignment === 'left' ? 'items-start' : alignment === 'right' ? 'items-end' : 'items-center';
  const footerColors = getFooterColors(el);

  return (
    <footer
      className={`w-full px-6 rounded-lg ${
        el.shadow ? 'shadow-md' : ''
      }`}
      style={{
        background: footerColors.background,
        color: footerColors.color,
        textAlign: alignment,
        paddingTop: padding,
        paddingBottom: padding,
        borderTop: el.showDivider ? '1px solid var(--theme-border, rgba(0,0,0,0.12))' : undefined,
      }}
    >
      <div
        className={isColumns ? 'mx-auto grid w-full max-w-6xl gap-10' : `mx-auto flex w-full max-w-6xl flex-col ${alignmentClass} gap-5`}
        style={isColumns ? {
          gridTemplateColumns: device === 'mobile' ? '1fr' : 'minmax(0, 1.25fr) minmax(0, 2fr)',
          textAlign: device === 'mobile' ? 'center' : alignment,
        } : undefined}
      >
        <div className={isColumns && device !== 'mobile' ? '' : `flex flex-col ${alignmentClass}`}>
          {(el.logoUrl || el.brand) && (
            <div className={`mb-3 flex items-center gap-2 ${
              isColumns && device !== 'mobile' && alignment === 'left' ? 'justify-start' :
                isColumns && device !== 'mobile' && alignment === 'right' ? 'justify-end' : 'justify-center'
            }`}>
              {el.logoUrl && (
                <img src={el.logoUrl} alt={el.brand ? `${el.brand} logo` : 'Footer logo'} className="h-8 w-auto object-contain"
                  onError={(e) => { e.target.style.display = 'none'; }} />
              )}
              {el.brand && <span className="text-lg font-bold">{el.brand}</span>}
            </div>
          )}
          {el.description && <p className="mb-4 max-w-sm text-sm leading-relaxed opacity-75">{el.description}</p>}
          {(contactEmail || contactPhone || el.address) && (
            <div className="flex flex-col gap-1 text-sm opacity-75">
              {contactEmailHref && <a href={contactEmailHref} className="hover:underline">{contactEmail}</a>}
              {contactPhoneHref && <a href={contactPhoneHref} className="hover:underline">{contactPhone}</a>}
              {el.address && <span>{el.address}</span>}
            </div>
          )}
          {socialLinks.length > 0 && (
            <div className={`mt-4 flex flex-wrap gap-2 ${isColumns && device !== 'mobile' ? '' : 'justify-center'}`}>
              {socialLinks.map(({ label, href }) => (
                <a key={`${label}-${href}`} href={href} target="_blank" rel="noopener noreferrer"
                  className="rounded-full border border-current/20 px-3 py-1 text-xs opacity-80 hover:opacity-100">
                  {label}
                </a>
              ))}
            </div>
          )}
        </div>

        {groups.length > 0 && (
          <nav aria-label="Footer navigation"
            className={isColumns ? 'grid gap-6' : 'flex flex-wrap justify-center gap-x-8 gap-y-5'}
            style={isColumns ? { gridTemplateColumns: device === 'mobile' ? '1fr' : `repeat(${columnCount}, minmax(0, 1fr))` } : undefined}>
            {groups.map((group, groupIndex) => (
              <div key={`${group.title}-${groupIndex}`} className="flex flex-col gap-2">
                {group.title && <h3 className="mb-1 text-sm font-semibold">{group.title}</h3>}
                {group.links.map(({ label, href }) => (
                  <a key={`${label}-${href}`} href={href} className={`${getResponsiveTypographyClasses(el, device)} opacity-75 hover:opacity-100 hover:underline`}>
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </nav>
        )}
      </div>

      {el.copyright && (
        <div className={`mx-auto mt-8 w-full max-w-6xl pt-4 ${el.showDivider ? 'border-t border-current/15' : ''} ${getResponsiveTypographyClasses(el, device)} opacity-70`}>
          {el.copyright}
        </div>
      )}
    </footer>
  );
}

/* ── Hero ────────────────────────────────────────────────────────────── */
function HeroPreview({ el, device }) {
  const alignCls = el.align === 'right' ? 'items-end text-right' : el.align === 'center' ? 'items-center text-center' : 'items-start text-left';
  const Tag = ['h1','h2','h3','h4'].includes(el.titleTag) ? el.titleTag : 'h1';

  // Pick the right background image for the currently simulated device,
  // falling back up the chain: mobile -> tablet -> desktop -> none.
  const bgImage =
    device === 'mobile'  ? (el.bgImageMobile || el.bgImageTablet || el.bgImageDesktop) :
    device === 'tablet'  ? (el.bgImageTablet || el.bgImageDesktop || el.bgImageMobile) :
                            (el.bgImageDesktop || el.bgImageTablet || el.bgImageMobile);

  const heightMode = el.heightMode || 'auto';
  const heightStyle =
    heightMode === 'fixed'    ? { minHeight: el.minHeight || 400 } :
    heightMode === 'viewport' ? { minHeight: `${el.viewportHeight || 60}vh` } :
    {}; // 'auto' — height follows content + paddingY only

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

  const paddingY =
    device === "mobile"
      ? verticalPadding.mobile
      : device === "tablet"
      ? verticalPadding.tablet
      : verticalPadding.desktop;

  const paddingX =
    device === "mobile"
      ? horizontalPadding.mobile
      : device === "tablet"
      ? horizontalPadding.tablet
      : horizontalPadding.desktop;

  const bgStyle = bgImage
    ? {
        backgroundImage: `linear-gradient(rgba(0,0,0,${el.bgOverlay ?? 0.3}), rgba(0,0,0,${el.bgOverlay ?? 0.3})), url(${bgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        ...heightStyle,
      }
    : { background: el.bg, ...heightStyle };

  const textColorWhenBgImage = bgImage ? '#ffffff' : undefined;

  return (
    <div
      className={`w-full rounded-xl flex flex-col gap-4 justify-center ${alignCls}`}
      style={{
        ...bgStyle,
        paddingTop: paddingY * 4,
        paddingBottom: paddingY * 4,
        paddingLeft: paddingX * 4,
        paddingRight: paddingX * 4,
      }}
    >
      <Tag
        className={getResponsiveTypographyClasses({ fontSize: el.titleSize, fontWeight: el.titleWeight, lineHeight: el.titleLineHeight }, device)}
        style={{
          color: el.titleColor || textColorWhenBgImage || '#111827',
          margin: 0,
        }}
      >
        {el.title}
      </Tag>
      <p className={getResponsiveTypographyClasses({ fontSize: el.subtitleSize, fontWeight: el.subtitleFontWeight, lineHeight: el.subtitleLineHeight }, device)} style={{ color: el.subtitleColor || textColorWhenBgImage || '#6b7280', margin: 0, maxWidth: 560 }}>
        {el.subtitle}
      </p>
      <button
        className={`mt-1 ${getResponsiveTypographyClasses({ fontSize: el.ctaSize, fontWeight: el.ctaFontWeight, lineHeight: el.ctaLineHeight }, device)} ${roundedCls[el.ctaRounded] || 'rounded-md'}`}
        style={{
          background: el.ctaBg || '#3b82f6',
          color: el.ctaColor || '#ffffff',
          padding: '10px 24px',
          border: 'none',
          pointerEvents: 'none',
          cursor: 'default',
        }}
      >
        {el.ctaLabel}
      </button>
    </div>
  );
}

function ImageTextPreview({ el, device }) {
  const imagePosition = el.imagePosition === 'right';
  return (
    <section
      className={`flex w-full flex-col overflow-hidden rounded-xl md:flex-row ${imagePosition ? 'md:flex-row-reverse' : ''}`}
      style={{ backgroundColor: resolveColor(el.bg, 'var(--theme-surface)'), color: resolveColor(el.color, 'var(--theme-text)'), ...getComponentAnimationStyle(el) }}
    >
      <img
        src={el.src}
        alt={el.alt || ''}
        className="h-56 w-full object-cover md:h-auto md:w-2/5"
        style={{ objectFit: el.objectFit || 'cover' }}
      />
      <div className={`flex flex-1 flex-col justify-center gap-4 p-6 md:p-10 ${device === 'mobile' ? 'text-center' : ''}`}>
        <h2 className="m-0 text-2xl font-bold leading-tight md:text-3xl">{el.title}</h2>
        <p className="m-0 whitespace-pre-line leading-relaxed opacity-80">{el.text}</p>
      </div>
      {el.animation && el.animation !== 'none' && <style>{COMPONENT_ANIMATION_CSS}</style>}
    </section>
  );
}

function CarouselPreview({ el, device }) {
  const slides = Array.isArray(el.slides)
    ? el.slides.filter((slide) => slide && typeof slide === 'object')
    : [];
  const [activeIndex, setActiveIndex] = useState(0);
  const swipeStart = useRef(null);
  const suppressClick = useRef(false);
  const duration = Math.max(0.1, Math.min(Number(el.transitionDuration) || 0.5, 3));
  const safeIndex = slides.length ? activeIndex % slides.length : 0;
  const goTo = (index) => setActiveIndex((index + slides.length) % slides.length);
  const handlePointerDown = (event) => {
    if (slides.length < 2 || event.button !== 0 || event.target.closest('button, a, input, textarea, select')) return;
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

  useEffect(() => {
    if (!el.autoPlay || slides.length < 2) return undefined;
    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % slides.length),
      Math.max(1, Math.min(Number(el.interval) || 5, 60)) * 1000
    );
    return () => window.clearInterval(timer);
  }, [el.autoPlay, el.interval, slides.length]);

  if (!slides.length) {
    return <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-gray-400">Add slides in the properties panel.</div>;
  }

  const activeSlide = slides[safeIndex] || slides[0];
  const carouselId = `carousel-${String(el.id || 'preview').replace(/[^a-zA-Z0-9_-]/g, '-')}`;
  const slideWidth = Math.max(1, Math.min(Number(el.slideWidth) || 30, 100));
  const slideGap = Math.max(0, Math.min(Number(el.slideGap ?? 16) || 0, 64));
  const textAlign = ['left', 'center', 'right'].includes(el.textAlign) ? el.textAlign : 'left';
  const adjacentSlides = [-1, 0, 1].map((offset) => {
    const index = (safeIndex + offset + slides.length) % slides.length;
    return { slide: slides[index], index, offset };
  });
  const scaleActiveSlide = el.activeScale !== false;
  const activeScale = Math.max(1.02, Math.min(Number(el.activeScaleValue ?? (typeof el.activeScale === 'number' ? el.activeScale : 1.06)) || 1.06, 1.2));
  const showArrows = el.showArrowsByDevice?.[device] ?? (el.showArrows !== false);
  const showDots = el.showDotsByDevice?.[device] ?? (el.showDots !== false);
  const getActiveSlideStyle = (isActive) => ({
    transform: isActive && scaleActiveSlide ? `scale(${activeScale})` : 'scale(1)',
    transition: `transform ${duration}s ease, box-shadow ${duration}s ease, outline-color ${duration}s ease`,
    zIndex: isActive ? 1 : 0,
    outline: isActive && el.activeBorder !== false ? `2px solid ${el.activeBorderColor || '#2563eb'}` : '2px solid transparent',
    boxShadow: isActive && el.activeHighlight !== false ? '0 12px 30px rgba(37, 99, 235, 0.25)' : 'none',
  });
  const getOverlayPositionStyle = () => {
    const position = ['top-left', 'top-center', 'top-right', 'center-left', 'center', 'center-right', 'bottom-left', 'bottom-center', 'bottom-right'].includes(el.textOverlayPosition)
      ? el.textOverlayPosition
      : 'bottom-left';
    const [vertical, horizontal = 'center'] = position === 'center' ? ['center', 'center'] : position.split('-');
    return {
      justifyContent: vertical === 'top' ? 'flex-start' : vertical === 'bottom' ? 'flex-end' : 'center',
      alignItems: horizontal === 'left' ? 'flex-start' : horizontal === 'right' ? 'flex-end' : 'center',
      textAlign: horizontal === 'left' ? 'left' : horizontal === 'right' ? 'right' : 'center',
    };
  };
  const imageAnimationStyle = getComponentAnimationStyle(el);
  const imageHeight = device === 'mobile' ? 190 : 320;
  const renderSlideContent = (slide, key, isActive, slideIndex) => {
    if (el.textOverlay && slide.image) {
      return (
        <div key={key} className="relative h-full w-full overflow-hidden rounded-lg" style={{ height: imageHeight }}>
          <img key={`${carouselId}-image-${slideIndex}`} draggable="false" src={slide.image} alt={slide.alt || ''} className="block h-full w-full object-cover" style={{ ...imageAnimationStyle, userSelect: 'none' }} />
          <div className="absolute inset-0 flex flex-col bg-gradient-to-t from-black/75 via-black/10 to-transparent p-5 text-white" style={getOverlayPositionStyle()}>
            {slide.title && <h3 className="m-0 text-lg font-semibold">{slide.title}</h3>}
            {slide.text && <p className="mb-0 mt-1 text-sm leading-relaxed">{slide.text}</p>}
          </div>
        </div>
      );
    }

    return (
      <>
        {slide.image && (
          <div className="h-full w-full overflow-hidden rounded-lg" style={{ height: imageHeight }}>
            <img key={`${carouselId}-image-${slideIndex}`} draggable="false" src={slide.image} alt={slide.alt || ''} className="block h-full w-full object-cover" style={{ ...imageAnimationStyle, userSelect: 'none' }} />
          </div>
        )}
        <div key={key} className="px-5 py-4" style={{ ...(isActive ? getComponentAnimationStyle(el) : {}), textAlign }}>
          {slide.title && <h3 className="m-0 text-lg font-semibold text-gray-900">{slide.title}</h3>}
          {slide.text && <p className="mb-0 mt-1 text-sm leading-relaxed text-gray-600">{slide.text}</p>}
        </div>
      </>
    );
  };
  const transitionStyle = el.transition === 'fade'
    ? { animation: `cbCarouselFade ${duration}s ease both`, width: `${slideWidth}%`, margin: '0 auto', ...getActiveSlideStyle(true) }
    : {};

  return (
    <section
      id={carouselId}
      aria-label="Image carousel"
      aria-roledescription="carousel"
      data-carousel-id={carouselId}
      className="relative w-full overflow-hidden rounded-xl bg-white"
      style={{ ...getComponentAnimationStyle(el), touchAction: 'pan-y' }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { swipeStart.current = null; }}
      onClick={(event) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.stopPropagation();
      }}
      onDragStart={(event) => event.preventDefault()}
    >
      {el.transition === 'fade' ? (
        <article id={`${carouselId}-slide-${safeIndex + 1}`} key={safeIndex} className="cb-carousel-motion w-full rounded-lg" style={transitionStyle}>
          {renderSlideContent(activeSlide, `${carouselId}-content-${safeIndex}`, true, safeIndex)}
        </article>
      ) : (
        <div
          className="cb-carousel-motion flex w-full items-center justify-center py-10"
          style={{ gap: `${slideGap}px`, transition: `transform ${duration}s ease` }}
        >
          {adjacentSlides.map(({ slide, index, offset }) => (
            <article id={`${carouselId}-slide-${offset + 2}-${index + 1}`} key={offset} className="shrink-0 rounded-lg" style={{ flex: `0 0 ${slideWidth}%`, ...getActiveSlideStyle(offset === 0) }}>
              {renderSlideContent(slide, offset === 0 ? `${carouselId}-content-${safeIndex}` : undefined, offset === 0, index)}
            </article>
          ))}
        </div>
      )}
      {slides.length > 1 && showArrows && (
        <>
          <button type="button" aria-label="Previous slide" onClick={(event) => { event.stopPropagation(); goTo(activeIndex - 1); }} className="absolute left-3 top-1/3 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70">
            <ChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Next slide" onClick={(event) => { event.stopPropagation(); goTo(activeIndex + 1); }} className="absolute right-3 top-1/3 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white hover:bg-black/70">
            <ChevronRight size={18} />
          </button>
        </>
      )}
      {slides.length > 1 && showDots && (
        <div className="flex justify-center gap-2 pb-3" role="group" aria-label="Choose carousel slide">
          {slides.map((_, index) => (
            <button key={index} type="button" aria-label={`Go to slide ${index + 1}`} aria-current={index === activeIndex} onClick={(event) => { event.stopPropagation(); goTo(index); }} className={`h-2.5 w-2.5 rounded-full ${index === activeIndex ? 'bg-blue-600' : 'bg-gray-300 hover:bg-gray-400'}`} />
          ))}
        </div>
      )}
      {(el.animation && el.animation !== 'none') || el.transition === 'fade' ? <style>{COMPONENT_ANIMATION_CSS}</style> : null}
    </section>
  );
}

/* ── Main export ─────────────────────────────────────────────────────── */
export default function ElementPreview({ el, device, publishedPages, draftPages, onNavigatePublished }) {
  const hideOn = el.hideOn || {};
  const hidden =
    (device === 'mobile'  && hideOn.mobile)  ||
    (device === 'tablet'  && hideOn.tablet)  ||
    (device === 'desktop' && hideOn.desktop);

  if (hidden) {
    return (
      <div className="px-2 py-1 border border-dashed border-orange-300 bg-orange-50 rounded text-xs text-orange-400 text-center select-none">
        Hidden on {device}
      </div>
    );
  }

  switch (el.type) {
    case 'generated-jsx':
      return <GeneratedJsxPreview componentName={el.componentName} jsx={el.jsx} componentProps={el.componentProps} />;

    case 'button': {
      const typography = getResponsiveTypographyStyles(el, device);
      const isSecondary = el.variant === 'secondary';
      const defaultBg = isSecondary ? 'var(--theme-bg)' : 'var(--theme-primary)';
      const defaultColor = isSecondary ? 'var(--theme-text)' : '#ffffff';
      const bg = resolveColor(el.bg, defaultBg);
      const color = resolveColor(el.color, defaultColor);
      const borderRadius = resolveRadius(el.rounded, 'var(--theme-radius-md)');
      return (
        <button
          className={`text-sm ${roundedCls[el.rounded] || ''} ${el.padding === 'sm' ? 'px-3 py-1.5' : el.padding === 'lg' ? 'px-6 py-3' : 'px-4 py-2'}`}
          style={{
            background: bg,
            color: color,
            border: isSecondary ? '1px solid var(--theme-border, #cbd5e1)' : 'none',
            borderRadius: borderRadius,
            fontFamily: 'var(--theme-font-button, inherit)',
            fontSize: typography.fontSize,
            fontWeight: typography.fontWeight,
            lineHeight: typography.lineHeight,
            pointerEvents: 'none',
            cursor: 'default',
          }}
        >
          {el.label}
        </button>
      );
    }

    case 'text': {
      const typography = getResponsiveTypographyStyles(el, device);
      const color = resolveColor(el.color, 'var(--theme-text)');
      return (
        <p
          className={`leading-relaxed ${getResponsiveTypographyClassName(el, device)} ${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'}`}
          style={{
            color: color,
            fontFamily: 'var(--theme-font-body, inherit)',
            fontSize: typography.fontSize,
            fontWeight: typography.fontWeight,
            lineHeight: typography.lineHeight,
            margin: 0,
          }}
        >
          {el.label}
        </p>
      );
    }

    case "radio": {
        const color = resolveColor(el.color, 'var(--theme-primary)');
        const textColor = resolveColor(el.textColor, 'var(--theme-text)');
        return (
          <label className="flex items-center gap-2" style={{ color: textColor }}>
            <input
              type="radio"
              name={el.group}
              value={el.value}
              checked={el.checked}
              onChange={() =>
                useBuilderStore
                  .getState()
                  .updateRadioSelection(el.id, true)
              }
              style={{
                accentColor: color,
                textAlign: el.align,
              }}
            />

            <span className={`${getResponsiveTypographyClasses({ fontSize: el.fontSize, fontWeight: el.fontWeight, lineHeight: el.lineHeight }, device)} ${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'}`} style={{ color: textColor }}>{el.label}</span>
          </label>
        );
    }

    case "checkbox": {
        const color = resolveColor(el.color, 'var(--theme-primary)');
        const textColor = resolveColor(el.textColor, 'var(--theme-text)');
        return (
          <div
            style={{
              display: "flex",
              justifyContent:
                el.align === "center"
                  ? "center"
                  : el.align === "right"
                  ? "flex-end"
                  : "flex-start",
            }}
          >
            <label className="flex items-center gap-2" style={{ color: textColor }}>
              <input
                type="checkbox"
                checked={el.checked}
                onChange={(e) =>
                  useBuilderStore.getState().updateElement(el.id, {
                    checked: e.target.checked,
                  })
                }
                style={{ accentColor: color }}
              />

              <span
                className={`${getResponsiveTypographyClasses({ fontSize: el.fontSize, fontWeight: el.fontWeight, lineHeight: el.lineHeight }, device)} ${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'}`}
                style={{ color: textColor }}
              >
                {el.label}
              </span>
            </label>
          </div>
        );
    }

    case 'heading': {
      const Tag = ['h1','h2','h3','h4','h5','h6'].includes(el.tag) ? el.tag : 'h2';
      const typography = getResponsiveTypographyStyles(el, device);
      const color = resolveColor(el.color, 'var(--theme-text)');
      return (
        <Tag
          className={`leading-tight ${getResponsiveTypographyClassName(el, device)} ${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'}`}
          style={{
            color: color,
            fontFamily: 'var(--theme-font-heading, inherit)',
            fontSize: typography.fontSize,
            fontWeight: typography.fontWeight,
            lineHeight: typography.lineHeight,
            margin: 0,
          }}
        >
          {el.label}
        </Tag>
      );
    }

    case 'input':
      {
      const typography = getResponsiveTypographyStyles(el, device);
      const bg = resolveColor(el.bg, 'var(--theme-bg)');
      const color = resolveColor(el.color, 'var(--theme-text)');
      const borderColor = resolveColor(el.borderColor, 'var(--theme-border)');
      const labelColor = resolveColor(el.labelColor, 'var(--theme-text-muted)');
      return (
        <div className="flex flex-col gap-1 w-full">
          <label className={`text-xs font-medium ${getResponsiveTypographyClasses(el, device)}`} style={{ color: labelColor, fontSize: typography.fontSize, fontWeight: typography.fontWeight, lineHeight: typography.lineHeight }}>{el.label}</label>
          <input type="text" placeholder={el.placeholder} disabled
            style={{
              backgroundColor: bg,
              borderColor: borderColor,
              color: color,
              borderRadius: resolveRadius(el.rounded, 'var(--theme-radius-sm)'),
            }}
            className="border px-3 py-2 text-sm w-full" />
        </div>
      );
      }

    case 'image': {
      const animationStyle = getComponentAnimationStyle(el);
      return (
        <>
          {Object.keys(animationStyle).length > 0 && <style>{COMPONENT_ANIMATION_CSS}</style>}
          <img src={el.src} alt={el.alt}
            className="object-cover"
            style={{ pointerEvents: 'none', width: `${el.width || 100}%`, height: el.height ? `${el.height}px` : 'auto', objectFit: el.objectFit || 'cover', borderRadius: resolveRadius(el.rounded, 'var(--theme-radius-md)'), ...animationStyle }}
            onError={(e) => { e.target.src = 'https://placehold.co/400x200/f3f4f6/9ca3af?text=Image'; }}
          />
        </>
      );
    }

    case 'image-text':
      return <ImageTextPreview el={el} device={device} />;

    case 'carousel':
      return <CarouselPreview el={el} device={device} />;


    case 'card': {
  const titleTypography = getResponsiveTypographyStyles(
    {
      fontSize: el.titleFontSize,
      fontWeight: el.titleFontWeight,
      lineHeight: el.titleLineHeight,
    },
    device
  );

  const subtitleTypography = getResponsiveTypographyStyles(
    {
      fontSize: el.subtitleFontSize,
      fontWeight: el.subtitleFontWeight,
      lineHeight: el.subtitleLineHeight,
    },
    device
  );

  const ctaTypography = getResponsiveTypographyStyles(
    {
      fontSize: el.ctaFontSize,
      fontWeight: el.ctaFontWeight,
      lineHeight: el.ctaLineHeight,
    },
    device
  );

  return (
    <div
      className="border overflow-hidden shadow-md w-full flex flex-col"
      style={{
        background: resolveColor(el.bg, 'var(--theme-surface)'),
        borderColor: 'var(--theme-border, #e2e8f0)',
        borderRadius: resolveRadius(el.rounded, 'var(--theme-radius-lg)'),
      }}
    >
      {el.image && (
        <img
          src={el.image}
          alt={el.imageAlt || ""}
          className="w-full h-32 object-cover"
          style={{ pointerEvents: "none" }}
          onError={(e) => {
            e.target.style.display = "none";
          }}
        />
      )}

      <div className="p-4 flex flex-col gap-2">

        {/* Title */}
        <p
          style={{
            margin: 0,
            color: resolveColor(el.titleColor, 'var(--theme-text)'),
            fontFamily: 'var(--theme-font-heading, inherit)',
            fontSize: titleTypography.fontSize,
            fontWeight: titleTypography.fontWeight,
            lineHeight: titleTypography.lineHeight,
          }}
        >
          {el.title}
        </p>

        {/* Subtitle */}
        <p
          style={{
            margin: 0,
            color: resolveColor(el.subtitleColor, 'var(--theme-text-muted)'),
            fontFamily: 'var(--theme-font-body, inherit)',
            fontSize: subtitleTypography.fontSize,
            fontWeight: subtitleTypography.fontWeight,
            lineHeight: subtitleTypography.lineHeight,
          }}
        >
          {el.subtitle}
        </p>

        {/* CTA Button */}
        {el.ctaLabel && (
          <button
            className="mt-3 self-start px-3 py-1.5"
            style={{
              background: resolveColor(el.ctaBg, 'var(--theme-primary)'),
              color: resolveColor(el.ctaColor, '#ffffff'),
              borderRadius: resolveRadius(el.ctaRounded || el.rounded, 'var(--theme-radius-md)'),
              fontFamily: 'var(--theme-font-button, inherit)',
              border: "none",
              pointerEvents: "none",
              cursor: "default",
              fontSize: ctaTypography.fontSize,
              fontWeight: ctaTypography.fontWeight,
              lineHeight: ctaTypography.lineHeight,
            }}
          >
            {el.ctaLabel}
          </button>
        )}

        {/* Link */}
        {el.link && !el.ctaLabel && (
          <span
            style={{
              color: resolveColor(el.ctaBg, 'var(--theme-primary)'),
              fontSize: ctaTypography.fontSize,
              fontWeight: ctaTypography.fontWeight,
              lineHeight: ctaTypography.lineHeight,
            }}
          >
            {el.link} →
          </span>
        )}
      </div>
    </div>
  );
}

    case 'badge':
      {
        const typography = getResponsiveTypographyStyles(el, device);
      return (
        <span className={`inline-flex items-center px-3 py-1 ${getResponsiveTypographyClasses(el, device)}`}
          style={{
            background: resolveColor(el.bg, 'var(--theme-primary)'),
            color: resolveColor(el.color, '#ffffff'),
            borderRadius: resolveRadius(el.rounded, 'var(--theme-radius-full)'),
            fontSize: typography.fontSize,
            fontWeight: typography.fontWeight,
            lineHeight: typography.lineHeight,
          }}>
          {el.label}
        </span>
      );
      }

    case "alert":
      {
      const titleTypography = getResponsiveTypographyStyles({ fontSize: el.titleFontSize || el.fontSize || { desktop: 16, tablet: 15, mobile: 14 }, fontWeight: el.titleFontWeight || el.fontWeight || { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, lineHeight: el.titleLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device);
      const messageTypography = getResponsiveTypographyStyles({ fontSize: el.messageFontSize || el.fontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.messageFontWeight || el.fontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, lineHeight: el.messageLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device);
      return (
          <div
              className={`rounded-md border p-3 ${
                  el.variant === "success"
                      ? "bg-green-50 border-green-300 text-green-700"
                      : el.variant === "warning"
                      ? "bg-yellow-50 border-yellow-300 text-yellow-700"
                      : el.variant === "error"
                      ? "bg-red-50 border-red-300 text-red-700"
                      : "bg-blue-50 border-blue-300 text-blue-700"
              }`}
          >
              <div className={getResponsiveTypographyClasses({ fontSize: el.titleFontSize || el.fontSize || { desktop: 16, tablet: 15, mobile: 14 }, fontWeight: el.titleFontWeight || el.fontWeight || { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, lineHeight: el.titleLineHeight || el.lineHeight || { desktop: 1.2, tablet: 1.3, mobile: 1.4 } }, device)} style={{ fontSize: titleTypography.fontSize, fontWeight: titleTypography.fontWeight, lineHeight: titleTypography.lineHeight }}>
                  {el.title}
              </div>

              <div className={`mt-1 ${getResponsiveTypographyClasses({ fontSize: el.messageFontSize || el.fontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.messageFontWeight || el.fontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, lineHeight: el.messageLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.5, mobile: 1.6 } }, device)}`} style={{ fontSize: messageTypography.fontSize, fontWeight: messageTypography.fontWeight, lineHeight: messageTypography.lineHeight }}>
                  {el.message}
              </div>

              {el.closable && (
                  <div className={`mt-2 ${getResponsiveTypographyClasses({ fontSize: el.messageFontSize || el.fontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.messageFontWeight || el.fontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, lineHeight: el.messageLineHeight || el.lineHeight || { desktop: 1.4, tablet: 1.5, mobile: 1.6 } }, device)}`}>
                      ✕ Close
                  </div>
              )}
          </div>
      );
      }

      case "loader":
        return (
          <div className="w-full flex justify-center">
            <div className="px-6 py-3 rounded-md border-2 border-dashed border-gray-300 bg-gray-50 text-gray-600 text-sm font-medium">
              ⟳ Loader
            </div>
          </div>
        );
    
    case "toggle": {
      const checked = Boolean(el.checked);
      return (
        <div className="w-full flex justify-center">
          <label className="inline-flex items-center gap-2" style={{ color: resolveColor(el.labelColor, 'var(--theme-text)') }}>
            <button type="button" role="switch" aria-checked={checked} aria-label={el.label} disabled
              className="relative h-6 w-11 shrink-0 rounded-full border-0 p-0 disabled:cursor-default"
              style={{ backgroundColor: checked ? resolveColor(el.color, 'var(--theme-primary)') : '#d1d5db' }}>
              <span aria-hidden="true" className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform"
                style={{ left: checked ? '22px' : '2px' }} />
            </button>
            <span className={`${getResponsiveTypographyClasses({ fontSize: el.fontSize, fontWeight: el.fontWeight, lineHeight: el.lineHeight }, device)} ${el.align === 'center' ? 'text-center' : el.align === 'right' ? 'text-right' : 'text-left'}`}>{el.label}</span>
          </label>
        </div>
      );
    }

    case 'divider':
      return <hr className="w-full" style={{ borderColor: resolveColor(el.color, 'var(--theme-border)'), borderTopWidth: el.thickness || 1, borderTopStyle: 'solid', margin: 0 }} />;

    case 'navbar':
      return <NavbarPreview el={el} device={device} publishedPages={publishedPages} draftPages={draftPages} onNavigatePublished={onNavigatePublished} />;

    case 'footer':
      return <FooterPreview el={el} device={device} />;

    case 'hero':
      return <HeroPreview el={el} device={device} />;

    case 'formgroup':
      {
      const titleTypography = { fontSize: el.titleFontSize || { desktop: 18, tablet: 16, mobile: 14 }, fontWeight: el.titleFontWeight || { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, lineHeight: el.titleLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } };
      const labelTypography = { fontSize: el.labelFontSize || { desktop: 12, tablet: 11, mobile: 10 }, fontWeight: el.labelFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, lineHeight: el.labelLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } };
      const checkboxTypography = { fontSize: el.checkboxFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.checkboxFontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, lineHeight: el.checkboxLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } };
      const buttonTypography = { fontSize: el.buttonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.buttonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.buttonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } };
      return (
        <div
          className="w-full rounded-xl border p-4 flex flex-col gap-3"
          style={{
            backgroundColor: resolveColor(el.bg, 'var(--theme-surface)'),
            borderColor: resolveColor(el.borderColor, 'var(--theme-border)'),
            borderRadius: resolveRadius(el.rounded, 'var(--theme-radius-lg)'),
          }}
        >
          <p className={`${getResponsiveTypographyClasses(titleTypography, device)}`} style={{ color: 'var(--theme-text, #0f172a)' }}>{el.title}</p>
          {normalizeFormFields(el.fields).map((field, index) => renderFormFieldPreview(field, index, { labelClass: getResponsiveTypographyClasses(labelTypography, device), checkboxClass: getResponsiveTypographyClasses(checkboxTypography, device) }))}
          <button
            className={`mt-1 px-4 py-2 ${getResponsiveTypographyClasses(buttonTypography, device)} self-start`}
            style={{
              backgroundColor: 'var(--theme-primary, #2563eb)',
              color: '#ffffff',
              borderRadius: resolveRadius(el.buttonRounded, 'var(--theme-radius-md)'),
              border: 'none',
              pointerEvents: 'none',
            }}
          >
            {el.buttonLabel}
          </button>
        </div>
      );
      }

    case 'modal': {
      return (
        <div className="w-full flex flex-col gap-2 p-2 border-2 rounded-lg">
          {el.modalButtonType === 'link' ? (
            <button
              disabled
              className={`underline self-start cursor-default ${getResponsiveTypographyClasses({ fontSize: el.modalButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.modalButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.modalButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device)}`}
              style={{ background: 'none', color: el.modalButtonColor || '#3b82f6',textDecoration: 'none', border: 'none', padding: 0 }}
            >
              {el.modalButtonLabel}
            </button>
          ) : (
            <button 
              disabled
              className={`self-start px-3 py-1.5 rounded-md cursor-default ${getResponsiveTypographyClasses({ fontSize: el.modalButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.modalButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.modalButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device)}`}
              style={{ background: el.modalButtonBg || '#3b82f6', color: el.modalButtonColor || '#ffffff', border: 'none' }}
            >
              {el.modalButtonLabel}
            </button>
          )}
        <div 
          className="mt-4 border-t pt-4"
          style={{ background: el.modalContentBg || '#ffffff' }}
        >
          <p className={`${getResponsiveTypographyClasses({ fontSize: el.modalTitleFontSize || { desktop: 16, tablet: 15, mobile: 14 }, fontWeight: el.modalTitleFontWeight || { desktop: '600', tablet: '600', mobile: '600' }, lineHeight: el.modalTitleLineHeight || { desktop: 1.2, tablet: 1.3, mobile: 1.4 } }, device)}`}>{el.modalContentTitle}</p>
          <RowsCanvas
            rows={el.rows || []}
            hops={[el.id]}
            device={device}
            nested
          />
        </div>
        </div>
      );
    }

case 'popover': {
  return (
    <div className="w-full flex flex-col gap-3 p-2 border rounded-lg">
      {el.popoverButtonType === 'link' ? (
        <button
          disabled
          className={`self-start ${getResponsiveTypographyClasses({ fontSize: el.popoverButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.popoverButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.popoverButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device)}`}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: el.popoverButtonColor || '#2563eb',
            textDecoration: 'underline',
            cursor: 'default',
          }}
        >
          {el.popoverButtonLabel}
        </button>
      ) : (
        <button
          disabled
          className={`px-3 py-2 rounded-md self-start ${getResponsiveTypographyClasses({ fontSize: el.popoverButtonFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.popoverButtonFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.popoverButtonLineHeight || { desktop: 1.4, tablet: 1.3, mobile: 1.2 } }, device)}`}
          style={{
            background: el.popoverButtonBg || '#2563eb',
            color: el.popoverButtonColor || '#ffffff',
            border: 'none',
            cursor: 'default',
          }}
        >
          {el.popoverButtonLabel}
        </button>
      )}

      <div
        className="border rounded-md p-3 bg-white shadow-sm"
        style={{ width: el.popoverContentWidth || '250px' }}
      >
          <p className={`mb-2 ${getResponsiveTypographyClasses({ fontSize: el.popoverTitleFontSize || { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: el.popoverTitleFontWeight || { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: el.popoverTitleLineHeight || { desktop: 1.2, tablet: 1.3, mobile: 1.4 } }, device)}`}>
          {el.popoverContentTitle}
        </p>

        <p className={`${getResponsiveTypographyClasses({ fontSize: el.popoverTextFontSize || { desktop: 12, tablet: 11, mobile: 10 }, fontWeight: el.popoverTextFontWeight || { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, lineHeight: el.popoverTextLineHeight || { desktop: 1.4, tablet: 1.5, mobile: 1.6 } }, device)} text-gray-600`}>
          {el.popoverContentText}
        </p>
      </div>
    </div>
  );
}

    default:
      return <div className="text-xs text-gray-400">Unknown: {el.type}</div>;
  }
}
