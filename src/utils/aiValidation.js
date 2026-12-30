const ALLOWED_ELEMENT_TYPES = new Set([
  'button',
  'text',
  'radio',
  'checkbox',
  'heading',
  'input',
  'image',
  'card',
  'badge',
  'alert',
  'toggle',
  'divider',
  'loader',
  'modal',
  'popover',
  'navbar',
  'hero',
  'formgroup',
  'footer',
]);

const DANGEROUS_CODE_PATTERNS = [
  { pattern: /<script\b/i, message: 'Contains a forbidden <script> tag.' },
  { pattern: /\bjavascript\s*:/i, message: 'Contains an unsafe javascript: URL.' },
  { pattern: /\beval\s*\(/i, message: 'Contains an unsafe eval() call.' },
  { pattern: /\bnew\s+Function\s*\(/i, message: 'Contains an unsafe new Function() call.' },
  { pattern: /\bdangerouslySetInnerHTML\b/i, message: 'Uses dangerouslySetInnerHTML.' },
  { pattern: /\bdocument\.write\s*\(/i, message: 'Uses document.write().' },
  { pattern: /\.innerHTML\s*=/i, message: 'Mutates innerHTML directly.' },
];

const UNSAFE_URL_PATTERN = /^\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i;
const HEX_COLOR_PATTERN = /^#[\da-f]{3,8}$/i;

export function validateAiLayout(layout) {
  const errors = [];
  const warnings = [];

  if (!layout || typeof layout !== 'object' || Array.isArray(layout)) {
    return { valid: false, errors: ['AI layout must be an object.'], warnings };
  }
  if (!Array.isArray(layout.rows) || layout.rows.length === 0) {
    return { valid: false, errors: ['AI layout does not contain any rows.'], warnings };
  }
  if (layout.rows.length > 40) {
    errors.push(`AI layout has too many rows (${layout.rows.length}/40).`);
  }

  let elementCount = 0;
  for (let rowIndex = 0; rowIndex < layout.rows.length; rowIndex += 1) {
    const row = layout.rows[rowIndex];
    if (!row || typeof row !== 'object' || !Array.isArray(row.cols) || row.cols.length === 0) {
      errors.push(`Row ${rowIndex + 1} has an invalid column structure.`);
      continue;
    }

    for (const col of row.cols) {
      if (!col || typeof col !== 'object' || !Array.isArray(col.elements)) {
        errors.push(`Row ${rowIndex + 1} contains an invalid column.`);
        continue;
      }

      for (const el of col.elements) {
        elementCount += 1;
        if (!el || typeof el !== 'object') {
          errors.push(`Row ${rowIndex + 1} contains an invalid element.`);
          continue;
        }
        if (!ALLOWED_ELEMENT_TYPES.has(el.type)) {
          errors.push(`Unsupported element type "${String(el.type || 'unknown')}" in row ${rowIndex + 1}.`);
        }

        for (const [key, value] of Object.entries(el)) {
          if (/^on[A-Z]/.test(key)) {
            errors.push(`Unsafe event handler "${key}" detected in ${el.type} element.`);
          }
          if (typeof value === 'string') {
            if (/<script\b/i.test(value)) {
              errors.push(`Script tag detected inside ${el.type}.${key}.`);
            }
            if (['src', 'href', 'link', 'url', 'image'].includes(key) && UNSAFE_URL_PATTERN.test(value)) {
              errors.push(`Unsafe URL detected in ${el.type}.${key}.`);
            }
          }
        }
      }
    }
  }

  if (elementCount === 0) {
    errors.push('AI layout does not contain any editable elements.');
  } else if (elementCount > 150) {
    warnings.push(`AI layout is large (${elementCount} elements) and may affect editor performance.`);
  }

  if (!layout.name || typeof layout.name !== 'string' || !layout.name.trim()) {
    warnings.push('AI layout is missing a page name; a default name will be used.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: { rows: layout.rows.length, elements: elementCount },
  };
}

export function validateAiJsx(jsxCode, maxLength = 200_000) {
  const errors = [];
  const warnings = [];

  if (typeof jsxCode !== 'string' || !jsxCode.trim()) {
    return { valid: false, errors: ['JSX code is empty.'], warnings };
  }

  if (jsxCode.length > maxLength) {
    errors.push(`JSX code exceeds the ${Math.ceil(maxLength / 1024)} KB safety limit.`);
  }

  for (const { pattern, message } of DANGEROUS_CODE_PATTERNS) {
    if (pattern.test(jsxCode)) {
      errors.push(message);
    }
  }

  if (!/\b(?:export\s+default|function\s+[A-Z]|const\s+[A-Z]\w*\s*=)/.test(jsxCode)) {
    warnings.push('No standard React component declaration or default export was detected.');
  }

  const openBraces = (jsxCode.match(/{/g) || []).length;
  const closeBraces = (jsxCode.match(/}/g) || []).length;
  if (openBraces !== closeBraces) {
    warnings.push('Curly braces appear unbalanced; inspect the JSX before saving.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAiTheme(themeVariation) {
  const errors = [];
  const warnings = [];

  if (!themeVariation || typeof themeVariation !== 'object') {
    return { valid: false, errors: ['Theme variation is invalid.'], warnings };
  }
  const config = themeVariation.configJson;
  if (!config || typeof config !== 'object') {
    return { valid: false, errors: ['Theme is missing design tokens (configJson).'], warnings };
  }

  const colors = config.colors;
  if (!colors || typeof colors !== 'object') {
    errors.push('Theme is missing color tokens.');
  } else {
    for (const key of ['primary', 'background', 'text']) {
      if (typeof colors[key] !== 'string' || !HEX_COLOR_PATTERN.test(colors[key].trim())) {
        errors.push(`Theme color token "${key}" is missing or invalid.`);
      }
    }
    if (colors.background && colors.text && colors.background.toLowerCase() === colors.text.toLowerCase()) {
      warnings.push('Theme text color matches background color; contrast will be unreadable.');
    }
  }

  if (typeof config.customCss === 'string' && /<script|javascript:|expression\s*\(/i.test(config.customCss)) {
    errors.push('Theme custom CSS contains unsafe expressions.');
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function validateAiPatches(patches) {
  const errors = [];
  const warnings = [];

  if (!Array.isArray(patches) || patches.length === 0) {
    return { valid: false, errors: ['No AI changes selected to apply.'], warnings };
  }

  for (const patch of patches) {
    if (!patch || typeof patch !== 'object') {
      errors.push('Invalid patch object.');
      continue;
    }
    if (!patch.elementId || !patch.field || typeof patch.after !== 'string') {
      errors.push('Patch is missing target element, field, or replacement value.');
      continue;
    }
    if (/<script\b/i.test(patch.after) || UNSAFE_URL_PATTERN.test(patch.after)) {
      errors.push(`Suggested value for ${patch.elementType || 'element'}.${patch.field} contains unsafe content.`);
    }
    if (patch.after.length > 500) {
      errors.push(`Suggested value for ${patch.elementType || 'element'}.${patch.field} exceeds 500 characters.`);
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}
