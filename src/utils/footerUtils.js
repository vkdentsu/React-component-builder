export function normalizeFooterHref(value) {
  const href = String(value || '').trim();
  if (!href || /[\r\n]/.test(href)) return null;

  if (/^https?:\/\//i.test(href)) {
    try {
      const url = new URL(href);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  if (/^(mailto:|tel:)/i.test(href)) return href;
  if (href.startsWith('/') && !href.startsWith('//')) return href;
  if (href.startsWith('#')) return href;
  return null;
}

export function getFooterColors(footer) {
  const background = footer?.bg || 'var(--theme-surface, #ffffff)';
  const color = footer?.color || 'var(--theme-text, #0f172a)';

  return {
    background: background.toLowerCase() === '#111827'
      ? 'var(--theme-surface, #ffffff)'
      : background,
    color: color.toLowerCase() === '#ffffff'
      ? 'var(--theme-text, #0f172a)'
      : color,
  };
}

function footerLabelHref(label) {
  const slug = String(label || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug ? `/${slug}` : '#';
}

export function getFooterNavigationGroups(footer) {
  const configuredGroups = String(footer?.linkGroups || '')
    .split(/\r?\n/)
    .map((line) => {
      const separator = line.indexOf('|');
      if (separator < 0) return null;

      const title = line.slice(0, separator).trim();
      const links = line
        .slice(separator + 1)
        .split(',')
        .map((item) => {
          const equals = item.indexOf('=');
          const label = (equals < 0 ? item : item.slice(0, equals)).trim();
          const rawHref = equals < 0 ? '' : item.slice(equals + 1).trim();
          if (!label) return null;

          const href = rawHref ? normalizeFooterHref(rawHref) : footerLabelHref(label);
          return href ? { label, href } : null;
        })
        .filter(Boolean);

      return title && links.length ? { title, links } : null;
    })
    .filter(Boolean);

  if (configuredGroups.length) return configuredGroups;

  const linkUrls = footer?.linkUrls && typeof footer.linkUrls === 'object' ? footer.linkUrls : {};
  const legacyLinks = String(footer?.links || '')
    .split(',')
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => ({
      label,
      href: normalizeFooterHref(linkUrls[label]) || footerLabelHref(label),
    }));

  return legacyLinks.length ? [{ title: '', links: legacyLinks }] : [];
}

export function parseFooterSocialLinks(value) {
  return String(value || '')
    .split(/\r?\n/)
    .map((line) => {
      const separator = line.indexOf('|');
      if (separator < 0) return null;

      const label = line.slice(0, separator).trim();
      const href = normalizeFooterHref(line.slice(separator + 1).trim());
      return label && href && /^https?:\/\//i.test(href) ? { label, href } : null;
    })
    .filter(Boolean);
}
