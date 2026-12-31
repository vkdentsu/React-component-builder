import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { arrayMove } from '@dnd-kit/sortable';
import { nanoid } from '../utils/nanoid';
import {
  updateRowsAtLocation,
  findLocation,
  findColLocation,
  findRowLocation,
  findElementById,
} from '../utils/treeHelpers';
import { validateImportJson, sanitizeRows } from '../utils/jsonImporter';
import {
  BUILT_IN_PRESET_THEMES,
  mergeThemes,
  normalizeThemeConfig,
} from '../utils/themeDefaults';
import { authenticatedFetch } from '../utils/api';
import { getAuthUserId } from '../utils/auth';

const userScopedStorage = {
  getItem: (name) => localStorage.getItem(`${name}:${getAuthUserId() || 'anonymous'}`),
  setItem: (name, value) => localStorage.setItem(`${name}:${getAuthUserId() || 'anonymous'}`, value),
  removeItem: (name) => localStorage.removeItem(`${name}:${getAuthUserId() || 'anonymous'}`),
};

const defaultElementProps = {
  button: {
    label: 'Click me',
    bg: 'var(--theme-primary)',
    color: '#ffffff',
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    lineHeight: { desktop: 1.2, tablet: 1.3, mobile: 1.5 },
    rounded: 'md',
    padding: 'md',
  },
  text: {
    label: 'Paragraph text here.',
    color: 'var(--theme-text)',
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    lineHeight: { desktop: 1.2, tablet: 1.3, mobile: 1.5 },
    align: 'left',
  },
  radio: {
    label: "Radio Button",
    group: "group1",
    value: "option1",
    checked: false,
    color: "var(--theme-primary)",
    textColor: "var(--theme-text)",
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    lineHeight: { desktop: 1.2, tablet: 1.3, mobile: 1.5 },
    align: "left",
  },
  checkbox: {
    label: "Checkbox",
    checked: false,
    value: "option1",
    color: "var(--theme-primary)",
    textColor: "var(--theme-text)",
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    lineHeight: { desktop: 1.2, tablet: 1.3, mobile: 1.5 },
    align: "left",
  },
  heading: {
    label: 'Section Heading',
    color: 'var(--theme-text)',
    fontSize: { desktop: 24, tablet: 20, mobile: 18 },
    fontWeight: { desktop: 'bold', tablet: 'medium', mobile: 'normal' },
    lineHeight: { desktop: 1.2, tablet: 1.3, mobile: 1.5 },
    align: 'left',
  },
  input: {
    placeholder: 'Enter value…', label: 'Label', type: 'text',
    fontSize: { desktop: 12, tablet: 11, mobile: 10 },
    fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' },
    lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
  },
  image: {
    src: 'https://placehold.co/600x300/e0e7ff/6366f1?text=Image',
    alt: 'Image',
    rounded: 'md',
    objectFit: 'cover',
    width: 100,
    height: '',
    animation: 'none',
    animationDuration: 0.6,
    animationDelay: 0,
  },
  'image-text': {
    src: 'https://placehold.co/640x420/e0e7ff/6366f1?text=Image',
    alt: 'Supporting visual',
    title: 'A story worth sharing',
    text: 'Pair a strong visual with a clear message. Edit this text to describe your product, service, or idea.',
    imagePosition: 'left',
    objectFit: 'cover',
    bg: 'var(--theme-surface, #ffffff)',
    color: 'var(--theme-text, #0f172a)',
    animation: 'none',
    animationDuration: 0.6,
    animationDelay: 0,
  },
  carousel: {
    slideWidth: 30,
    slideGap: 16,
    textAlign: 'left',
    textOverlay: false,
    textOverlayPosition: 'bottom-left',
    activeScale: 1.06,
    activeBorder: true,
    activeBorderColor: '#2563eb',
    activeHighlight: true,
    slides: [
      { image: 'https://placehold.co/1200x520/e0e7ff/6366f1?text=Slide+1', alt: 'First slide', title: 'First slide', text: 'Add a short description for this slide.' },
      { image: 'https://placehold.co/1200x520/dbeafe/2563eb?text=Slide+2', alt: 'Second slide', title: 'Second slide', text: 'Share another highlight with your audience.' },
      { image: 'https://placehold.co/1200x520/fce7f3/db2777?text=Slide+3', alt: 'Third slide', title: 'Third slide', text: 'Keep adding slides to tell your story.' },
    ],
    showArrows: true,
    showDots: true,
    showArrowsByDevice: { desktop: true, tablet: true, mobile: true },
    showDotsByDevice: { desktop: true, tablet: true, mobile: true },
    autoPlay: false,
    interval: 5,
    transition: 'slide',
    transitionDuration: 0.5,
    animation: 'none',
    animationDuration: 0.6,
    animationDelay: 0,
  },
  // card: { image: '', imageAlt: '', title: 'Card title', subtitle: 'Supporting description text.', bg: '#ffffff', ctaLabel: '', ctaBg: '#3b82f6', ctaColor: '#ffffff', link: '' },
  card: {
    image: '',
    imageAlt: '',

    title: 'Card title',
    titleColor: 'var(--theme-text)',
    titleFontSize: {
      desktop: 24,
      tablet: 20,
      mobile: 18,
    },
    titleFontWeight: {
      desktop: 'bold',
      tablet: 'medium',
      mobile: 'normal',
    },
    titleLineHeight: {
      desktop: 1.2,
      tablet: 1.3,
      mobile: 1.5,
    },

    subtitle: 'Supporting description text.',
    subtitleColor: 'var(--theme-text-muted)',
    subtitleFontSize: {
      desktop: 16,
      tablet: 15,
      mobile: 14,
    },
    subtitleFontWeight: {
      desktop: 'normal',
      tablet: 'normal',
      mobile: 'normal',
    },
    subtitleLineHeight: {
      desktop: 1.4,
      tablet: 1.5,
      mobile: 1.6,
    },

    ctaLabel: 'Learn More',

    ctaBg: 'var(--theme-primary)',
    ctaColor: '#ffffff',

    ctaFontSize: {
      desktop: 14,
      tablet: 13,
      mobile: 12,
    },
    ctaFontWeight: {
      desktop: 'medium',
      tablet: 'medium',
      mobile: 'medium',
    },
    ctaLineHeight: {
      desktop: 1.2,
      tablet: 1.3,
      mobile: 1.4,
    },

    bg: 'var(--theme-surface)',
    rounded: 'lg',

    link: '',
  },
  badge: {
    label: 'Badge', bg: 'var(--theme-primary)', color: '#ffffff',
    fontSize: { desktop: 12, tablet: 11, mobile: 10 },
    fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' },
    lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
  },
  alert: {
    title: "Alert", message: "This is an alert message.", variant: "info", closable: false,
    bg: "#e0f2fe", color: "#0369a1", icon: true,
    titleFontSize: { desktop: 16, tablet: 15, mobile: 14 },
    titleFontWeight: { desktop: 'bold', tablet: 'bold', mobile: 'bold' },
    titleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    messageFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    messageFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    messageLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
  },
  toggle: {
    label: 'Toggle',
    checked: false,
    color: '#3b82f6',
    labelColor: '#000000',
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: '500', tablet: '500', mobile: '400' },
    lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    align: 'left',
  },
  divider: { color: '#e5e7eb', thickness: 1 },
  loader: { loaderType: "spinner", size: "md", color: "#3b82f6", speed: 1, label: "Loading...", showLabel: true },
  modal: {
    modalButtonLabel: 'Open Modal', modalButtonType: 'button', modalButtonBg: '#3b82f6', modalButtonColor: '#ffffff',
    modalButtonFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    modalButtonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    modalButtonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    modalTitleFontSize: { desktop: 18, tablet: 16, mobile: 14 },
    modalTitleFontWeight: { desktop: '600', tablet: '600', mobile: '600' },
    modalTitleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    modalContenttitle: 'Modal Title', modalContentbg: '#ffffff', modalContentwidth: '500px',
  },
  popover: {
    popoverButtonLabel: 'Open Popover', popoverButtonType: 'button', popoverButtonBg: '#3b82f6', popoverButtonColor: '#ffffff',
    popoverButtonFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    popoverButtonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    popoverButtonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    popoverTitleFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    popoverTitleFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    popoverTitleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    popoverTextFontSize: { desktop: 12, tablet: 11, mobile: 10 },
    popoverTextFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    popoverTextLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    popoverContentTitle: 'Popover', popoverContentText: 'This is a popover.', popoverContentPosition: 'bottom', popoverContentBg: '#ffffff', popoverContentColor: '#111827', popoverContentWidth: '280px',
  },
  navbar: {
    brand: 'Brand', logoUrl: '', logoAlign: 'left', links: 'Home, Features, Pricing, Contact', submenus: '', bg: '#ffffff', color: '#111827', shadow: true,
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
  },
  hero: {
    title: 'Build something great',
    titleTag: 'h1',
    titleSize: { desktop: 40, tablet: 32, mobile: 24 },
    titleColor: '#111827',
    titleWeight: { desktop: 'bold', tablet: 'medium', mobile: 'normal' },
    titleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    subtitle: 'A short supporting line about your product or page.',
    subtitleSize: { desktop: 18, tablet: 16, mobile: 14 },
    subtitleColor: '#6b7280',
    subtitleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    ctaLabel: 'Get started',
    ctaBg: '#3b82f6',
    ctaColor: '#ffffff',
    ctaSize: { desktop: 15, tablet: 14, mobile: 13 },
    ctaLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    ctaRounded: 'md',
    bg: '#eef2ff',
    bgImageMobile: '',
    bgImageTablet: '',
    bgImageDesktop: '',
    bgOverlay: 0.3,
    align: 'center',
    heightMode: 'auto',
    minHeight: 400,
    viewportHeight: 60,
    verticalPadding: { desktop: 8, tablet: 6, mobile: 4 },
    horizontalPadding: { desktop: 8, tablet: 6, mobile: 4 },
  },
  formgroup: {
    title: 'Contact us',
    titleFontSize: { desktop: 18, tablet: 16, mobile: 14 },
    titleFontWeight: { desktop: 'bold', tablet: 'bold', mobile: 'bold' },
    titleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    labelFontSize: { desktop: 12, tablet: 11, mobile: 10 },
    labelFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' },
    labelLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    checkboxFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    checkboxFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' },
    checkboxLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    buttonFontSize: { desktop: 14, tablet: 13, mobile: 12 },
    buttonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    buttonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    fields: [
      { label: 'Name', type: 'input', placeholder: 'Enter your name', inputType: 'text', validationType: 'none', validationRegex: '', validationMessage: '' },
      { label: 'Message', type: 'textarea', placeholder: 'Tell us more' },
      { label: 'Role', type: 'dropdown', options: 'View, Edit' },
      { label: 'Subscribe', type: 'checkbox' },
    ],
    buttonLabel: 'Submit',
  },
  footer: {
    brand: 'Brand', logoUrl: '', logoAlign: 'left',
    links: 'Privacy Policy, Terms, Contact, Support', submenus: '',
    layout: 'columns',
    description: '',
    linkGroups: 'Company|About=/about, Careers=/careers, Contact=/contact\nResources|Blog=/blog, Help Center=/help\nLegal|Privacy Policy=/privacy, Terms=/terms',
    linkColumns: 3,
    socialLinks: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    copyright: '© 2026 Company',
    showDivider: true,
    padding: 'md',
    bg: 'var(--theme-surface, #ffffff)', color: 'var(--theme-text, #0f172a)', textAlign: 'center', shadow: false,
    fontSize: { desktop: 14, tablet: 13, mobile: 12 },
    fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' },
    lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 },
    paddingTop: { desktop: 16, tablet: 14, mobile: 12 },
    paddingBottom: { desktop: 16, tablet: 14, mobile: 12 },
  },
  'generated-jsx': {
    componentProps: {},
  },
};

// Element types that can hold nested rows
const makeElement = (type) => {
  const base = {
    id: nanoid(),
    type,
    hideOn: { mobile: false, tablet: false, desktop: false },
    ...JSON.parse(JSON.stringify(defaultElementProps[type] || {})),
  };
  if (type === 'container') base.rows = [];
  return base;
};

const makeColumn = (flex = 1) => ({ id: nanoid(), flex, elements: [] });

const makeRow = (cols = 2) => ({
  id: nanoid(),
  gap: {
    desktop: 4,
    tablet: 3,
    mobile: 2,
  },
  stackOnMobile: true,

  // Responsive Vertical Padding
  verticalPadding: {
    desktop: 2,
    tablet: 2,
    mobile: 2,
  },

  // Responsive Horizontal Padding
  horizontalPadding: {
    desktop: 4,
    tablet: 3,
    mobile: 2,
  },

  cols: Array.from({ length: cols }, () => makeColumn()),
});

const createDefaultRows = () => {
  const navbarRow = makeRow(1);
  navbarRow.cols[0].elements.push(makeElement("navbar"));

  const heroRow = makeRow(1);
  heroRow.cols[0].elements.push(makeElement("hero"));

  const footerRow = makeRow(1);
  footerRow.cols[0].elements.push(makeElement("footer"));

  return [navbarRow, heroRow, footerRow];
};

const createTemplateElement = (type, props) => ({
  ...makeElement(type),
  ...props,
});

const createTemplateRow = (...elements) => {
  const row = makeRow(1);
  row.cols[0].elements = elements;
  return row;
};

const createLandingPageRows = () => {
  const [navbarRow, heroRow, footerRow] = createDefaultRows();
  navbarRow.cols[0].elements[0] = createTemplateElement('navbar', {
    brand: 'Acme',
    links: 'Home, Features, Pricing, Contact',
  });
  heroRow.cols[0].elements[0] = createTemplateElement('hero', {
    title: 'Build something remarkable',
    subtitle: 'A clear introduction to your product, service, or big idea.',
    ctaLabel: 'Get started',
  });

  const featuresHeading = createTemplateRow(createTemplateElement('heading', {
    label: 'Everything you need to get started',
    align: 'center',
  }));
  const featuresRow = makeRow(3);
  [
    ['Plan with confidence', 'Bring your ideas and next steps together.'],
    ['Work more efficiently', 'Spend less time on busywork and more time building.'],
    ['Grow at your pace', 'A flexible foundation that can grow with your needs.'],
  ].forEach(([title, subtitle], index) => {
    featuresRow.cols[index].elements.push(createTemplateElement('card', {
      title,
      subtitle,
      ctaLabel: 'Learn more',
    }));
  });

  footerRow.cols[0].elements[0] = createTemplateElement('footer', {
    brand: 'Acme',
    copyright: '(c) 2026 Acme. All rights reserved.',
  });

  return [navbarRow, heroRow, featuresHeading, featuresRow, footerRow];
};

const createLoginPageRows = () => {
  const navbarRow = createTemplateRow(createTemplateElement('navbar', {
    brand: 'Acme',
    links: 'Home, Help',
  }));
  const headingRow = createTemplateRow(createTemplateElement('heading', {
    label: 'Welcome back',
    align: 'center',
  }));
  const formRow = makeRow(3);
  formRow.cols[1].elements.push(createTemplateElement('formgroup', {
    title: 'Sign in to your account',
    fields: [
      {
        label: 'Email address',
        type: 'input',
        inputType: 'email',
        placeholder: 'you@example.com',
        required: true,
        icon: 'mail',
      },
      {
        label: 'Password',
        type: 'input',
        inputType: 'password',
        placeholder: 'Enter your password',
        required: true,
        icon: 'lock',
      },
    ],
    buttonLabel: 'Sign in',
  }));
  const footerRow = createTemplateRow(createTemplateElement('footer', {
    brand: 'Acme',
    links: 'Privacy Policy, Help',
  }));

  return [navbarRow, headingRow, formRow, footerRow];
};

const createPortfolioPageRows = () => {
  const [navbarRow, heroRow, footerRow] = createDefaultRows();
  navbarRow.cols[0].elements[0] = createTemplateElement('navbar', {
    brand: 'Alex Morgan',
    links: 'Work, About, Contact',
  });
  heroRow.cols[0].elements[0] = createTemplateElement('hero', {
    title: "Hi, I'm Alex Morgan",
    subtitle: 'Designer and developer creating thoughtful digital experiences.',
    ctaLabel: 'Explore my work',
  });

  const projectsHeading = createTemplateRow(createTemplateElement('heading', {
    label: 'Selected projects',
    align: 'center',
  }));
  const projectsRow = makeRow(3);
  [
    ['Northstar', 'A clean, customer-focused product experience.'],
    ['Fieldnotes', 'A visual identity and digital home for a creative studio.'],
    ['Daybreak', 'A simple mobile experience for everyday routines.'],
  ].forEach(([title, subtitle], index) => {
    projectsRow.cols[index].elements.push(createTemplateElement('card', {
      title,
      subtitle,
      ctaLabel: 'View project',
    }));
  });

  const aboutRow = makeRow(2);
  aboutRow.cols[0].elements.push(createTemplateElement('heading', {
    label: 'A little about me',
  }));
  aboutRow.cols[1].elements.push(createTemplateElement('text', {
    label: 'I partner with people and teams to turn complex ideas into useful, polished products. This is a starting point—make it yours.',
  }));
  footerRow.cols[0].elements[0] = createTemplateElement('footer', {
    brand: 'Alex Morgan',
    links: 'Email, LinkedIn, GitHub',
    copyright: '(c) 2026 Alex Morgan',
  });

  return [navbarRow, heroRow, projectsHeading, projectsRow, aboutRow, footerRow];
};

const createContactPageRows = () => {
  const [navbarRow, heroRow, footerRow] = createDefaultRows();
  navbarRow.cols[0].elements[0] = createTemplateElement('navbar', {
    brand: 'Acme',
    links: 'Home, About, Contact',
  });
  heroRow.cols[0].elements[0] = createTemplateElement('hero', {
    title: "Let's talk",
    subtitle: "Have a question or an idea? Send us a message and we'll be in touch.",
    ctaLabel: 'Contact us',
  });

  const formRow = makeRow(3);
  formRow.cols[1].elements.push(createTemplateElement('formgroup', {
    title: 'Send us a message',
    fields: [
      { label: 'Name', type: 'input', placeholder: 'Your name', required: true, icon: 'user' },
      { label: 'Email address', type: 'input', inputType: 'email', placeholder: 'you@example.com', required: true, icon: 'mail' },
      { label: 'Message', type: 'textarea', placeholder: 'How can we help?', required: true },
    ],
    buttonLabel: 'Send message',
  }));

  footerRow.cols[0].elements[0] = createTemplateElement('footer', {
    brand: 'Acme',
    links: 'Privacy Policy, Support',
  });

  return [navbarRow, heroRow, formRow, footerRow];
};

export const PAGE_TEMPLATES = [
  {
    id: 'header-hero-footer',
    name: 'Header, Hero & Footer',
    createRows: createDefaultRows,
  },
  {
    id: 'landing-page',
    name: 'Landing Page',
    createRows: createLandingPageRows,
  },
  {
    id: 'login-page',
    name: 'Login Page',
    createRows: createLoginPageRows,
  },
  {
    id: 'portfolio-page',
    name: 'Portfolio Page',
    createRows: createPortfolioPageRows,
  },
  {
    id: 'contact-page',
    name: 'Contact Page',
    createRows: createContactPageRows,
  },
];

export const createPageTemplateRows = (templateId) => {
  if (!templateId) return [];

  const template = PAGE_TEMPLATES.find((item) => item.id === templateId);
  if (!template) {
    throw new Error(`Unknown page template: ${templateId}`);
  }

  return template.createRows();
};

const makeDocument = (name = 'My Component') => ({
  id: nanoid(),
  name,
  rows: createDefaultRows(),
});

function slugify(name) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'theme';
}

const responsiveTypographyFields = {
  input: { fontSize: { desktop: 12, tablet: 11, mobile: 10 }, fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
  navbar: { fontSize: { desktop: 14, tablet: 13, mobile: 12 }, fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
  badge: { fontSize: { desktop: 12, tablet: 11, mobile: 10 }, fontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, lineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
  alert: { titleFontSize: { desktop: 16, tablet: 15, mobile: 14 }, titleFontWeight: { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, titleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, messageFontSize: { desktop: 14, tablet: 13, mobile: 12 }, messageFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, messageLineHeight: { desktop: 1.4, tablet: 1.5, mobile: 1.2 } },
  modal: { modalButtonFontSize: { desktop: 14, tablet: 13, mobile: 12 }, modalButtonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, modalButtonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, modalTitleFontSize: { desktop: 18, tablet: 16, mobile: 14 }, modalTitleFontWeight: { desktop: '600', tablet: '600', mobile: '600' }, modalTitleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
  popover: { popoverButtonFontSize: { desktop: 14, tablet: 13, mobile: 12 }, popoverButtonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, popoverButtonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, popoverTitleFontSize: { desktop: 14, tablet: 13, mobile: 12 }, popoverTitleFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, popoverTitleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, popoverTextFontSize: { desktop: 12, tablet: 11, mobile: 10 }, popoverTextFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, popoverTextLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
  formgroup: { titleFontSize: { desktop: 18, tablet: 16, mobile: 14 }, titleFontWeight: { desktop: 'bold', tablet: 'bold', mobile: 'bold' }, titleLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, labelFontSize: { desktop: 12, tablet: 11, mobile: 10 }, labelFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'normal' }, labelLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, checkboxFontSize: { desktop: 14, tablet: 13, mobile: 12 }, checkboxFontWeight: { desktop: 'normal', tablet: 'normal', mobile: 'normal' }, checkboxLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 }, buttonFontSize: { desktop: 14, tablet: 13, mobile: 12 }, buttonFontWeight: { desktop: 'medium', tablet: 'medium', mobile: 'medium' }, buttonLineHeight: { desktop: 1.4, tablet: 1.3, mobile: 1.2 } },
};

const migrateResponsiveTypography = (element) => {
  const fields = responsiveTypographyFields[element.type];
  let next = element;
  if (
    (element.type === 'navbar' || element.type === 'footer')
    && Array.isArray(next.links)
  ) {
    next = { ...element };
    const links = next.links
      .map((link) => typeof link === 'string'
        ? { label: link }
        : link && typeof link === 'object'
          ? link
          : null)
      .filter((link) => typeof (link?.label || link?.name || link?.title) === 'string');
    const linkUrls = {
      ...(next.linkUrls && typeof next.linkUrls === 'object' ? next.linkUrls : {}),
    };

    links.forEach((link) => {
      const label = link.label || link.name || link.title;
      const href = link.url || link.href;
      if (typeof href === 'string') linkUrls[label] = href;
    });

    next.links = links.map((link) => link.label || link.name || link.title).join(', ');
    next.linkUrls = linkUrls;
  }
  if (!fields) return next;
  next = { ...next };
  if (element.type === 'alert' && next.fontSize && !next.titleFontSize) {
    next.titleFontSize = next.fontSize;
    next.titleFontWeight = next.fontWeight;
    next.titleLineHeight = next.lineHeight;
    next.messageFontSize = next.fontSize;
    next.messageFontWeight = next.fontWeight;
    next.messageLineHeight = next.lineHeight;
  }
  Object.entries(fields).forEach(([field, fallback]) => {
    const value = next[field];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      next[field] = { ...fallback, ...value };
    } else if (value !== undefined && value !== null && value !== '') {
      next[field] = { desktop: value, tablet: value, mobile: value };
    } else {
      next[field] = { ...fallback };
    }
  });
  if (next.rows) next.rows = migrateRows(next.rows);
  return next;
};

function migrateRows(rows = []) {
  return rows.map((row) => ({
    ...row,
    cols: (row.cols || []).map((col) => ({
      ...col,
      elements: (col.elements || []).map(migrateResponsiveTypography),
    })),
  }));
}

function collectRowTreeIds(rows, ids) {
  for (const row of rows) {
    if (row.id) ids.add(row.id);
    for (const col of row.cols || []) {
      if (col.id) ids.add(col.id);
      for (const element of col.elements || []) {
        if (element.id) ids.add(element.id);
        if (Array.isArray(element.rows)) collectRowTreeIds(element.rows, ids);
      }
    }
  }
}

const HISTORY_LIMIT = 50;
const AI_EDITABLE_FIELDS = new Set([
  'alt',
  'align',
  'bg',
  'brand',
  'color',
  'copyright',
  'ctaBg',
  'ctaColor',
  'ctaLabel',
  'label',
  'links',
  'rounded',
  'subtitle',
  'subtitleColor',
  'textAlign',
  'title',
  'titleColor',
]);
const customFontsStorageKey = () =>
  `component-builder-custom-fonts:${getAuthUserId() || 'anonymous'}`;

const readStoredCustomFonts = () => {
  if (typeof window === 'undefined') return [];

  try {
    const stored = window.localStorage.getItem(customFontsStorageKey());
    return stored ? JSON.parse(stored) : [];
  } catch (error) {
    console.warn('Failed to read stored custom fonts', error);
    return [];
  }
};

const writeStoredCustomFonts = (fonts) => {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(customFontsStorageKey(), JSON.stringify(fonts));
  } catch (error) {
    console.warn('Failed to save custom fonts', error);
  }
};

const useBuilderStore = create(
  persist(
    (set, get) => ({
      // Documents 
      documents: [makeDocument('My Component')],
      activeDocId: null, // set on first access below
      publishingResults: {},
      setPublishingResults: (documentId, result) => set((state) => ({
        publishingResults: {
          ...state.publishingResults,
          [documentId]: result,
        },
      })),

      // Database Page Integration
      builderMode: 'component',
      activeDbPageId: null,
      pageMeta: { name: 'My Page', slug: 'my-page', themeId: '', status: 'DRAFT' },

      setPageMeta: (patch) =>
        set((s) => ({
          pageMeta: { ...s.pageMeta, ...patch },
        })),

      setActiveDbPageId: (id) => set({ activeDbPageId: id }),

      loadPageFromDb: async (pageRecord) => {
        if (!pageRecord) return;
        const rawContent = pageRecord.contentJson || {};
        let rawRows;
        if (rawContent.type === 'generated-jsx' && typeof rawContent.jsx === 'string') {
          const row = makeRow(1);
          const generatedElement = makeElement('generated-jsx');
          generatedElement.componentName = pageRecord.name || 'Generated Component';
          generatedElement.jsx = rawContent.jsx;
          generatedElement.componentProps = rawContent.componentProps || {};
          row.cols[0].elements.push(generatedElement);
          rawRows = [row];
        } else {
          rawRows = Array.isArray(rawContent.rows)
            ? rawContent.rows
            : Array.isArray(rawContent)
              ? rawContent
              : [];
        }
        const sanitizedRows = migrateRows(sanitizeRows(rawRows));
        const docName = pageRecord.name || 'Page';

        const pageDoc = {
          id: pageRecord.id || nanoid(),
          name: docName,
          rows: sanitizedRows,
        };

        const assignedThemeId = pageRecord.themeId || rawContent.themeId || '';
        const available = get().availableThemes || [];

        // 1. Try availableThemes in store
        let assignedTheme = available.find((t) => t.id === assignedThemeId);

        // 2. Try pageRecord.theme if it contains a non-empty configJson
        if (
          !assignedTheme &&
          pageRecord.theme?.configJson &&
          typeof pageRecord.theme.configJson === 'object' &&
          Object.keys(pageRecord.theme.configJson).length > 0
        ) {
          assignedTheme = {
            ...pageRecord.theme,
            configJson: normalizeThemeConfig(pageRecord.theme.configJson),
            isPreset: false,
          };
        }

        // 3. Try presets if assignedThemeId is a preset id
        if (!assignedTheme && assignedThemeId && String(assignedThemeId).startsWith('preset-')) {
          assignedTheme = BUILT_IN_PRESET_THEMES.find((t) => t.id === assignedThemeId);
        }

        // 4. If assignedThemeId is a database theme not yet in availableThemes, fetch it from API
        if (!assignedTheme && assignedThemeId && !String(assignedThemeId).startsWith('preset-')) {
          try {
            const res = await authenticatedFetch(`/api/themes/${assignedThemeId}`);
            if (res.ok) {
              const themeRes = await res.json();
              if (themeRes?.data?.id) {
                assignedTheme = {
                  ...themeRes.data,
                  configJson: normalizeThemeConfig(themeRes.data.configJson),
                  isPreset: false,
                };
              }
            }
          } catch (err) {
            console.warn('Failed to fetch assigned theme from server:', err);
          }
        }

        const finalTheme = assignedTheme
          ? {
              ...assignedTheme,
              configJson: normalizeThemeConfig(assignedTheme.configJson),
            }
          : get().activeTheme || BUILT_IN_PRESET_THEMES[0];

        const nextAvailableThemes = assignedTheme
          ? mergeThemes([assignedTheme, ...available], BUILT_IN_PRESET_THEMES)
          : available;

        set({
          builderMode: 'page',
          device: 'desktop',
          activeDbPageId: pageRecord.id,
          pageMeta: {
            name: pageRecord.name || 'Untitled Page',
            slug: pageRecord.slug || '',
            projectId: pageRecord.projectId || null,
            projectSlug: pageRecord.project?.slug || null,
            themeId: assignedThemeId || finalTheme.id || '',
            status: pageRecord.status || 'DRAFT',
            version: pageRecord.version || 1,
          },
          documents: [pageDoc],
          activeDocId: pageDoc.id,
          rows: sanitizedRows,
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
          activeTheme: finalTheme,
          availableThemes: nextAvailableThemes,
          ...(rawContent.globalFont ? { globalFont: rawContent.globalFont } : {}),
        });
      },

      initNewDbPage: ({ name = 'New Page', slug = 'new-page', themeId = '', rows = [] } = {}) => {
        const doc = { ...makeDocument(name), rows };
        const defaultId = get().defaultThemeId;
        const defaultTheme = get().availableThemes.find((t) => t.id === defaultId)
          || get().availableThemes[0]
          || BUILT_IN_PRESET_THEMES[0];
        const resolvedThemeId = themeId || defaultTheme.id;
        const appliedTheme = get().availableThemes.find((t) => t.id === resolvedThemeId)
          || BUILT_IN_PRESET_THEMES.find((t) => t.id === resolvedThemeId)
          || defaultTheme;

        set({
          builderMode: 'page',
          device: 'desktop',
          activeDbPageId: null,
          pageMeta: {
            name,
            slug,
            themeId: resolvedThemeId,
            status: 'DRAFT',
          },
          documents: [doc],
          activeDocId: doc.id,
          rows,
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
          activeTheme: appliedTheme,
        });
      },

      loadComponentFromDb: (componentRecord) => {
        if (!componentRecord) return;

        const content = componentRecord.contentJson || {};
        let sourceRows = Array.isArray(content.rows) ? content.rows : [];
        if (content.type === 'generated-jsx' && typeof content.jsx === 'string') {
          const row = makeRow(1);
          const generatedElement = makeElement('generated-jsx');
          generatedElement.componentName = content.baseName || componentRecord.name || 'Generated Component';
          generatedElement.jsx = content.jsx;
          generatedElement.componentProps = content.componentProps || {};
          row.cols[0].elements.push(generatedElement);
          sourceRows = [row];
        }
        const rows = migrateRows(sanitizeRows(sourceRows));
        const current = get();
        const syncedDocs = current.documents.map((document) =>
          document.id === current.activeDocId ? { ...document, rows: current.rows } : document
        );
        const existing = syncedDocs.find((document) => document.dbComponentId === componentRecord.id);
        const componentDoc = existing
          ? { ...existing, name: componentRecord.name, rows, dbComponentId: componentRecord.id }
          : {
            id: nanoid(),
            dbComponentId: componentRecord.id,
            name: componentRecord.name,
            rows,
          };
        const documents = existing
          ? syncedDocs.map((document) => document.id === existing.id ? componentDoc : document)
          : [...syncedDocs, componentDoc];

        set({
          builderMode: 'component',
          documents,
          activeDocId: componentDoc.id,
          rows,
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
          ...(content.globalFont ? { globalFont: content.globalFont } : {}),
          ...(Array.isArray(content.customFonts) ? { customFonts: content.customFonts } : {}),
          ...(content.device ? { device: content.device } : {}),
        });
      },

      markComponentSaved: (componentRecord) => {
        if (!componentRecord) return;
        const { activeDocId, documents, rows } = get();
        set({
          documents: documents.map((document) => document.id === activeDocId
            ? {
              ...document,
              name: componentRecord.name,
              rows,
              dbComponentId: componentRecord.id,
            }
            : document),
        });
      },


      rows: createDefaultRows(),
      selectedId: null,
      selectedType: null,
      device: 'desktop',
      globalFont: "'Inter', sans-serif",
      customFonts: readStoredCustomFonts(),

      setGlobalFont: (font) =>
        set({
          globalFont: font,
        }),

      addCustomFont: (font) =>
        set((state) => {
          const existingIndex = state.customFonts.findIndex(
            (existingFont) => existingFont.name.toLowerCase() === font.name.toLowerCase()
          );

          const nextFonts = existingIndex >= 0
            ? state.customFonts.map((existingFont, index) => index === existingIndex ? { ...existingFont, ...font } : existingFont)
            : [...state.customFonts, font];

          writeStoredCustomFonts(nextFonts);
          return { customFonts: nextFonts };
        }),

      // ── Themes ─────────────────────────────────────────────────
      defaultThemeId: 'preset-0',
      activeTheme: BUILT_IN_PRESET_THEMES[0],
      availableThemes: BUILT_IN_PRESET_THEMES,
      isThemeModalOpen: false,
      themeModalInitialTab: 'palette',
      themeLoading: false,
      themeError: null,

      setDefaultTheme: (themeId) =>
        set((state) => {
          const target = state.availableThemes.find((t) => t.id === themeId)
            || BUILT_IN_PRESET_THEMES.find((t) => t.id === themeId);
          return {
            defaultThemeId: themeId,
            ...(target ? { activeTheme: { ...target, configJson: normalizeThemeConfig(target.configJson) } } : {}),
            ...(state.builderMode === 'page' || state.activeDbPageId
              ? { pageMeta: { ...state.pageMeta, themeId: target ? target.id : themeId } }
              : {}),
          };
        }),

      openThemeModal: (tab = 'palette') =>
        set({ isThemeModalOpen: true, themeModalInitialTab: tab }),

      closeThemeModal: () =>
        set({ isThemeModalOpen: false }),

      fetchThemes: async () => {
        set({ themeLoading: true, themeError: null });
        try {
          const res = await authenticatedFetch('/api/themes');
          if (!res.ok) throw new Error('Failed to fetch themes');
          const json = await res.json();
          const serverThemes = (json.data || []).map((t) => ({
            ...t,
            configJson: normalizeThemeConfig(t.configJson),
            isPreset: false,
          }));

          const combined = mergeThemes(serverThemes, BUILT_IN_PRESET_THEMES);
          const currentActive = get().activeTheme;
          let nextActive = currentActive;

          // If currently editing a page with an assigned themeId, always ensure that theme is applied!
          const activePageThemeId = (get().builderMode === 'page' || get().activeDbPageId) ? get().pageMeta?.themeId : null;
          if (activePageThemeId && combined.some((t) => t.id === activePageThemeId)) {
            nextActive = combined.find((t) => t.id === activePageThemeId);
          } else if (!currentActive || !combined.some((t) => t.id === currentActive.id)) {
            nextActive = combined[0];
          } else {
            const match = combined.find((t) => t.id === currentActive.id);
            if (match) nextActive = match;
          }

          set({
            availableThemes: combined,
            activeTheme: nextActive,
            themeLoading: false,
          });
          return combined;
        } catch (err) {
          console.warn('fetchThemes fallback to presets:', err.message);
          const fallbackList = mergeThemes(get().availableThemes || [], BUILT_IN_PRESET_THEMES);
          const activePageThemeId = (get().builderMode === 'page' || get().activeDbPageId) ? get().pageMeta?.themeId : null;
          const fallbackActive = (activePageThemeId && fallbackList.find((t) => t.id === activePageThemeId))
            || get().activeTheme
            || fallbackList[0];
          set({
            themeLoading: false,
            themeError: err.message,
            availableThemes: fallbackList,
            activeTheme: fallbackActive,
          });
          return fallbackList;
        }
      },

      selectTheme: (themeId) =>
        set((state) => {
          const target = state.availableThemes.find((t) => t.id === themeId)
            || BUILT_IN_PRESET_THEMES.find((t) => t.id === themeId);
          if (!target) return {};
          return {
            activeTheme: {
              ...target,
              configJson: normalizeThemeConfig(target.configJson),
            },
            ...(state.builderMode === 'page' || state.activeDbPageId
              ? { pageMeta: { ...state.pageMeta, themeId: target.id } }
              : {}),
          };
        }),

      applyThemeDraft: (theme) =>
        set((state) => ({
          activeTheme: {
            ...(state.activeTheme || {}),
            ...theme,
            configJson: normalizeThemeConfig(theme.configJson),
          },
          ...(theme?.id && (state.builderMode === 'page' || state.activeDbPageId)
            ? { pageMeta: { ...state.pageMeta, themeId: theme.id } }
            : {}),
        })),

      createTheme: async ({ name, slug: requestedSlug, configJson }) => {
        set({ themeLoading: true, themeError: null });
        try {
          const trimmedName = typeof name === 'string' ? name.trim() : '';
          if (!trimmedName) throw new Error('Please enter a theme name.');

          const normalizedTokens = normalizeThemeConfig(configJson);
          const themes = get().availableThemes;

          if (themes.some((theme) => theme.name?.trim().toLowerCase() === trimmedName.toLowerCase())) {
            throw new Error(`A theme named "${trimmedName}" already exists. Please choose a different name.`);
          }

          let slug = requestedSlug || slugify(trimmedName);
          if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
            throw new Error('Theme slug must use lowercase letters, numbers, and hyphens only.');
          }
          if (themes.some((theme) => theme.slug?.toLowerCase() === slug.toLowerCase())) {
            throw new Error(`A theme with slug "${slug}" already exists. Please choose a different slug.`);
          }

          const response = await authenticatedFetch('/api/themes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: trimmedName,
              slug,
              configJson: normalizedTokens,
            }),
          });
          const json = await response.json();

          if (!response.ok) {
            throw new Error(json.error?.message || 'Failed to create theme');
          }
          if (!json?.data?.id) {
            throw new Error('The server did not return the created theme.');
          }

          const newTheme = {
            ...json.data,
            configJson: normalizeThemeConfig(json.data.configJson),
            _count: { pages: 0 },
            isPreset: false,
          };

          set((s) => ({
            availableThemes: mergeThemes([newTheme, ...s.availableThemes], BUILT_IN_PRESET_THEMES),
            activeTheme: newTheme,
            themeLoading: false,
            ...(s.builderMode === 'page' || s.activeDbPageId
              ? { pageMeta: { ...s.pageMeta, themeId: newTheme.id } }
              : {}),
          }));
          return newTheme;
        } catch (err) {
          set({ themeLoading: false, themeError: err.message });
          throw err;
        }
      },

      updateTheme: async (id, { name, slug, configJson }) => {
        set({ themeLoading: true, themeError: null });
        try {
          // If editing a preset, automatically fork it as a new custom theme
          if (String(id).startsWith('preset-') || get().availableThemes.find((t) => t.id === id)?.isPreset) {
            return await get().createTheme({
              name: `${name || get().activeTheme?.name} (Custom)`,
              slug,
              configJson: configJson || get().activeTheme?.configJson,
            });
          }

          const data = {};
          if (typeof name === 'string') {
            const trimmedName = name.trim();
            if (!trimmedName) throw new Error('Please enter a theme name.');
            if (get().availableThemes.some((theme) =>
              theme.id !== id &&
              theme.name?.trim().toLowerCase() === trimmedName.toLowerCase())) {
              throw new Error(`A theme named "${trimmedName}" already exists. Please choose a different name.`);
            }
            data.name = trimmedName;
          }
          if (typeof slug === 'string') {
            if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
              throw new Error('Theme slug must use lowercase letters, numbers, and hyphens only.');
            }
            if (get().availableThemes.some((theme) =>
              theme.id !== id &&
              theme.slug?.toLowerCase() === slug.toLowerCase())) {
              throw new Error(`A theme with slug "${slug}" already exists. Please choose a different slug.`);
            }
            data.slug = slug;
          }
          if (configJson) {
            data.configJson = normalizeThemeConfig(configJson);
          }

          const res = await authenticatedFetch(`/api/themes/${id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          });
          const json = await res.json();
          if (!res.ok) throw new Error(json.error?.message || 'Failed to update theme');

          const updated = {
            ...json.data,
            configJson: normalizeThemeConfig(json.data.configJson),
            isPreset: false,
          };

          set((s) => ({
            availableThemes: mergeThemes(
              s.availableThemes.map((t) => (t.id === id ? { ...t, ...updated } : t)),
              BUILT_IN_PRESET_THEMES
            ),
            activeTheme: s.activeTheme?.id === id ? { ...s.activeTheme, ...updated } : s.activeTheme,
            themeLoading: false,
          }));
          return updated;
        } catch (err) {
          set({ themeLoading: false, themeError: err.message });
          throw err;
        }
      },

      cloneTheme: async (themeId, newName) => {
        set({ themeLoading: true, themeError: null });
        try {
          const source =
            get().availableThemes.find((t) => t.id === themeId) || get().activeTheme;
          if (!source) throw new Error('Select a theme to duplicate.');
          return await get().createTheme({
            name: newName || `${source.name} (Copy)`,
            configJson: source.configJson,
          });
        } catch (err) {
          set({ themeLoading: false, themeError: err.message });
          throw err;
        }
      },

      deleteTheme: async (id) => {
        set({ themeLoading: true, themeError: null });
        try {
          const target = get().availableThemes.find((t) => t.id === id);
          if (String(id).startsWith('preset-') || target?.isPreset) {
            throw new Error('Default preset themes cannot be deleted.');
          }

          const res = await authenticatedFetch(`/api/themes/${id}`, { method: 'DELETE' });
          if (!res.ok) {
            const json = await res.json().catch(() => ({}));
            throw new Error(json.error?.message || 'Failed to delete theme');
          }

          set((s) => {
            const nextList = mergeThemes(
              s.availableThemes.filter((t) => t.id !== id),
              BUILT_IN_PRESET_THEMES
            );
            const nextActive = s.activeTheme?.id === id ? nextList[0] || null : s.activeTheme;
            return {
              availableThemes: nextList,
              activeTheme: nextActive,
              themeLoading: false,
            };
          });
        } catch (err) {
          set({ themeLoading: false, themeError: err.message });
          throw err;
        }
      },


      _history: { past: [], future: [] },

      // History
      _pushHistory: () => {
        const { rows, _history } = get();
        set({
          _history: {
            past: [...(_history.past.slice(-(HISTORY_LIMIT - 1))), rows],
            future: [],
          },
        });
      },

      canUndo: () => get()._history.past.length > 0,
      canRedo: () => get()._history.future.length > 0,

      undo: () =>
        set((s) => {
          if (!s._history.past.length) return {};
          const previous = s._history.past[s._history.past.length - 1];
          const newPast = s._history.past.slice(0, -1);
          return {
            rows: previous,
            _history: { past: newPast, future: [s.rows, ...s._history.future] },
            selectedId: null,
            selectedType: null,
          };
        }),

      redo: () =>
        set((s) => {
          if (!s._history.future.length) return {};
          const [next, ...rest] = s._history.future;
          return {
            rows: next,
            _history: { past: [...s._history.past, s.rows], future: rest },
            selectedId: null,
            selectedType: null,
          };
        }),

      // ── Device ────────────────────────────────────────────────
      setDevice: (device) => set({ device }),

      // ── Rows ──────────────────────────────────────────────────
      addRow: (cols = 2, hops = []) => {
        get()._pushHistory();
        const row = makeRow(cols);
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, hops, (local) => [...local, row]),
          selectedId: row.id,
          selectedType: 'row',
        }));
        return row.id;
      },

      insertRows: (sourceRows, hops = [], afterRowId = null) => {
        if (!Array.isArray(sourceRows) || sourceRows.length === 0) return 0;

        const state = get();
        const existingIds = new Set();
        collectRowTreeIds(state.rows, existingIds);
        const rowsToInsert = sanitizeRows(sourceRows, existingIds);
        if (rowsToInsert.length === 0) return 0;

        state._pushHistory();
        set((current) => ({
          rows: updateRowsAtLocation(current.rows, hops, (localRows) => {
            const targetIndex = afterRowId
              ? localRows.findIndex((row) => row.id === afterRowId)
              : -1;
            const insertionIndex = targetIndex >= 0 ? targetIndex + 1 : localRows.length;
            const boundedIndex = Math.max(0, insertionIndex);
            return [
              ...localRows.slice(0, boundedIndex),
              ...rowsToInsert,
              ...localRows.slice(boundedIndex),
            ];
          }),
          selectedId: null,
          selectedType: null,
        }));
        return rowsToInsert.length;
      },

      removeRow: (rowId) => {
        const loc = findRowLocation(get().rows, rowId);
        if (!loc) return;
        get()._pushHistory();
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) => local.filter((r) => r.id !== rowId)),
          selectedId: s.selectedId === rowId ? null : s.selectedId,
          selectedType: s.selectedId === rowId ? null : s.selectedType,
        }));
      },

      // ── Row Duplication ───────────────────────────────────────
      duplicateRow: (rowId) => {
        const loc = findRowLocation(get().rows, rowId);
        if (!loc) return;

        get()._pushHistory();

        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) => {
            const index = local.findIndex((row) => row.id === rowId);
            if (index === -1) return local;

            const copiedRow = regenerateIds(JSON.parse(JSON.stringify(local[index])));

            const rows = [...local];
            rows.splice(index + 1, 0, copiedRow);
            return rows;
          }),
        }));
      },

      setRowCols: (rowId, count) => {
        const loc = findRowLocation(get().rows, rowId);
        if (!loc) return;
        get()._pushHistory();
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) => {
              if (r.id !== rowId) return r;
              const cur = r.cols;
              if (count > cur.length) {
                return { ...r, cols: [...cur, ...Array.from({ length: count - cur.length }, () => makeColumn())] };
              }
              return { ...r, cols: cur.slice(0, count) };
            })
          ),
        }));
      },

      updateRow: (rowId, patch) => {
        const loc = findRowLocation(get().rows, rowId);
        if (!loc) return;
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) => (r.id === rowId ? { ...r, ...patch } : r))
          ),
        }));
      },

      updateColFlex: (rowId, colId, flex) => {
        const loc = findRowLocation(get().rows, rowId);
        if (!loc) return;
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== rowId ? r : { ...r, cols: r.cols.map((c) => (c.id === colId ? { ...c, flex } : c)) }
            )
          ),
        }));
      },

      // ── Elements ──────────────────────────────────────────────
      addElement: (colId, type) => {
        const loc = findColLocation(get().rows, colId);
        if (!loc) return null;
        get()._pushHistory();
        const el = makeElement(type);
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== loc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) => (c.id !== colId ? c : { ...c, elements: [...c.elements, el] })),
              }
            )
          ),
          selectedId: el.id,
          selectedType: 'element',
        }));
        return el.id;
      },

      removeElement: (elId) => {
        const loc = findLocation(get().rows, elId);
        if (!loc) return;
        get()._pushHistory();
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== loc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) =>
                  c.id !== loc.colId ? c : { ...c, elements: c.elements.filter((e) => e.id !== elId) }
                ),
              }
            )
          ),
          selectedId: s.selectedId === elId ? null : s.selectedId,
          selectedType: s.selectedId === elId ? null : s.selectedType,
        }));
      },

      updateElement: (elId, patch) => {
        const loc = findLocation(get().rows, elId);
        if (!loc) return;
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== loc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) =>
                  c.id !== loc.colId ? c : {
                    ...c,
                    elements: c.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
                  }
                ),
              }
            )
          ),
        }));
      },

      applyElementPatches: (patches) => {
        if (!Array.isArray(patches) || patches.length === 0 || patches.length > 8) {
          throw new Error('Select between 1 and 8 AI changes to apply.');
        }

        const currentRows = get().rows;
        const patchKeys = new Set();
        for (const patch of patches) {
          const key = `${patch?.elementId}:${patch?.field}`;
          const element = findElementById(currentRows, patch?.elementId);
          if (
            !patch ||
            typeof patch.elementId !== 'string' ||
            !element ||
            !AI_EDITABLE_FIELDS.has(patch?.field) ||
            typeof patch.before !== 'string' ||
            typeof patch.after !== 'string' ||
            patch.after.length > 500 ||
            !patch.after.trim() ||
            patch.after === patch.before ||
            element[patch.field] !== patch.before ||
            patchKeys.has(key)
          ) {
            throw new Error('The page changed after this review. Run the review again before applying suggestions.');
          }
          patchKeys.add(key);
        }

        let nextRows = currentRows;
        for (const patch of patches) {
          const location = findLocation(nextRows, patch.elementId);
          if (!location) {
            throw new Error('A suggested page element no longer exists. Run the review again.');
          }
          nextRows = updateRowsAtLocation(nextRows, location.hops, (localRows) =>
            localRows.map((row) => row.id !== location.rowId ? row : {
              ...row,
              cols: row.cols.map((column) => column.id !== location.colId ? column : {
                ...column,
                elements: column.elements.map((element) => element.id === patch.elementId
                  ? { ...element, [patch.field]: patch.after }
                  : element),
              }),
            })
          );
        }

        get()._pushHistory();
        set({ rows: nextRows, selectedId: null, selectedType: null });
        return patches.length;
      },

      updateRadioSelection: (id, checked) =>
        set((state) => {
          const rows = structuredClone(state.rows);
          rows.forEach(row => {
            row.cols.forEach(col => {
              const current = col.elements.find(
                e => e.id === id
              );
              if (!current) return;
              col.elements.forEach(el => {
                if (
                  el.type === "radio" &&
                  el.group === current.group
                ) {
                  el.checked = false;
                }
              });
              current.checked = checked;
            });
          });
          return { rows };
        }),

      // ── Reorder elements within a column ─────────────────────
      reorderElements: (colId, oldIndex, newIndex) => {
        const loc = findColLocation(get().rows, colId);
        if (!loc) return;
        get()._pushHistory();
        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== loc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) =>
                  c.id !== colId ? c : { ...c, elements: arrayMove(c.elements, oldIndex, newIndex) }
                ),
              }
            )
          ),
        }));
      },

      // ── duplicate elements within a column ─────────────────────
      duplicateElement: (elId) => {
        const loc = findLocation(get().rows, elId);
        if (!loc) return;

        const originalElement = findElementById(get().rows, elId);
        if (!originalElement) return;

        get()._pushHistory();

        // Deep clone then regenerate every id in the subtree so
        const cloned = JSON.parse(JSON.stringify(originalElement));
        const duplicatedElement = {
          ...cloned,
          id: nanoid(),
          ...(cloned.rows ? { rows: cloned.rows.map(regenerateIds) } : {}),
        };

        set((s) => ({
          rows: updateRowsAtLocation(s.rows, loc.hops, (local) =>
            local.map((r) =>
              r.id !== loc.rowId
                ? r
                : {
                  ...r,
                  cols: r.cols.map((c) => {
                    if (c.id !== loc.colId) return c;

                    const index = c.elements.findIndex(
                      (e) => e.id === elId
                    );

                    const elements = [...c.elements];

                    elements.splice(
                      index + 1,
                      0,
                      duplicatedElement
                    );

                    return {
                      ...c,
                      elements,
                    };
                  }),
                }
            )
          ),
          selectedId: duplicatedElement.id,
          selectedType: 'element',
        }));
      },

      // ── Move element to another column (any depth) ───────────
      moveElement: (elId, toColId, toIndex = -1) => {
        const fromLoc = findLocation(get().rows, elId);
        if (!fromLoc) return;
        const el = findElementById(get().rows, elId);
        if (!el) return;

        get()._pushHistory();

        set((s) => {
          // 1. remove from source
          let rows = updateRowsAtLocation(s.rows, fromLoc.hops, (local) =>
            local.map((r) =>
              r.id !== fromLoc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) =>
                  c.id !== fromLoc.colId ? c : { ...c, elements: c.elements.filter((e) => e.id !== elId) }
                ),
              }
            )
          );

          // 2. insert into destination
          const toLoc = findColLocation(rows, toColId);
          if (!toLoc) return { rows };

          rows = updateRowsAtLocation(rows, toLoc.hops, (local) =>
            local.map((r) =>
              r.id !== toLoc.rowId ? r : {
                ...r,
                cols: r.cols.map((c) => {
                  if (c.id !== toColId) return c;
                  const els = [...c.elements];
                  els.splice(toIndex >= 0 ? toIndex : els.length, 0, el);
                  return { ...c, elements: els };
                }),
              }
            )
          );

          return { rows };
        });
      },

      // ── Selection ──────────────────────────────────────────────
      select: (id, type) => set({ selectedId: id, selectedType: type }),
      deselect: () => set({ selectedId: null, selectedType: null }),

      // ── Helpers ───────────────────────────────────────────────
      getSelectedRow: () => {
        const { rows, selectedId, selectedType } = get();
        if (selectedType !== 'row') return null;
        return findRowObject(rows, selectedId);
      },

      getSelectedElement: () => {
        const { rows, selectedId, selectedType } = get();
        if (selectedType !== 'element') return null;
        return findElementById(rows, selectedId);
      },

      findElementLocation: (elId) => findLocation(get().rows, elId),

      clearAll: () => {
        get()._pushHistory();
        set({ rows: [], selectedId: null, selectedType: null });
      },

      // ── Multi-document management ────────────────────────────
      newDocument: () => {
        const { documents, rows, activeDocId } = get();
        const syncedDocs = documents.map((d) => (d.id === activeDocId ? { ...d, rows } : d));
        const doc = makeDocument(`Component ${documents.length + 1}`);
        set({
          documents: [...syncedDocs, doc],
          activeDocId: doc.id,
          rows: createDefaultRows(),
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
        });
      },

      newComponent: () => {
        const { documents, rows, activeDocId } = get();
        const syncedDocs = documents.map((d) => (d.id === activeDocId ? { ...d, rows } : d));
        const doc = { ...makeDocument(`Component ${documents.length + 1}`), rows: [] };
        set({
          builderMode: 'component',
          documents: [...syncedDocs, doc],
          activeDocId: doc.id,
          rows: [],
          activeDbPageId: null,
          pageMeta: { name: 'My Page', slug: 'my-page', themeId: '', status: 'DRAFT' },
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
        });
      },

      openAiBuilderDocument: (input, sourcePrompt = '', savedComponentId = null) => {
        const { documents, rows, activeDocId } = get();
        const syncedDocs = documents.map((document) =>
          document.id === activeDocId ? { ...document, rows } : document
        );
        const themeId = get().activeTheme?.id || BUILT_IN_PRESET_THEMES[0].id;

        let name = 'AI Generated Page';
        let aiRows = [];
        if (input) {
          const validation = validateImportJson(input);
          if (!validation.isValid) {
            throw new Error(validation.error || 'Invalid AI-generated page layout.');
          }

          const data = validation.data;
          const rawRows = Array.isArray(data.rows) ? data.rows : Array.isArray(data) ? data : [];
          if (!rawRows.length) {
            throw new Error('The AI-generated page does not contain any rows.');
          }
          name = typeof data.name === 'string' && data.name.trim()
            ? data.name.trim()
            : name;
          aiRows = migrateRows(sanitizeRows(rawRows));
        }

        const slug = name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'ai-generated-page';
        const aiDocument = {
          id: nanoid(),
          name,
          rows: aiRows,
          source: 'ai',
          sourcePrompt: typeof sourcePrompt === 'string' ? sourcePrompt.slice(0, 4000) : '',
          dbComponentId: typeof savedComponentId === 'string' ? savedComponentId : null,
        };
        set({
          builderMode: 'page',
          activeDbPageId: null,
          pageMeta: { name, slug, themeId, status: 'DRAFT' },
          ...(typeof input?.globalFont === 'string' ? { globalFont: input.globalFont } : {}),
          documents: [...syncedDocs, aiDocument],
          activeDocId: aiDocument.id,
          rows: aiDocument.rows,
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
        });
        return aiDocument;
      },

      switchDocument: (docId) => {
        const { documents, rows, activeDocId } = get();
        if (docId === activeDocId) return;
        const syncedDocs = documents.map((d) => (d.id === activeDocId ? { ...d, rows } : d));
        const target = syncedDocs.find((d) => d.id === docId);
        if (!target) return;
        set({
          documents: syncedDocs,
          activeDocId: docId,
          rows: target.rows,
          selectedId: null,
          selectedType: null,
          _history: { past: [], future: [] },
        });
      },

      renameDocument: (docId, name) => {
        set((s) => {
          const document = s.documents.find((item) => item.id === docId);
          return {
            documents: s.documents.map((item) => (item.id === docId ? { ...item, name } : item)),
            ...(docId === s.activeDocId && document?.source === 'ai'
              ? { pageMeta: { ...s.pageMeta, name } }
              : {}),
          };
        });
      },

      deleteDocument: (docId) => {
        const { documents, activeDocId, rows } = get();
        if (documents.length <= 1) return; // keep at least one
        const remaining = documents.filter((d) => d.id !== docId);
        if (docId === activeDocId) {
          const next = remaining[0];
          set({
            documents: remaining,
            activeDocId: next.id,
            rows: next.rows,
            selectedId: null,
            selectedType: null,
            _history: { past: [], future: [] },
          });
        } else {
          const syncedDocs = remaining.map((d) => (d.id === activeDocId ? { ...d, rows } : d));
          set({ documents: syncedDocs });
        }
      },

      duplicateDocument: (docId) => {
        const { documents, rows, activeDocId } = get();
        const syncedDocs = documents.map((d) => (d.id === activeDocId ? { ...d, rows } : d));
        const source = syncedDocs.find((d) => d.id === docId);
        if (!source) return;
        const copy = {
          id: nanoid(),
          name: `${source.name} copy`,
          rows: JSON.parse(JSON.stringify(source.rows)),
        };
        set({ documents: [...syncedDocs, copy] });
      },

      importJson: (input, { mode = 'replace', docName } = {}) => {
        const validation = validateImportJson(input);
        if (!validation.isValid) {
          throw new Error(validation.error || 'Invalid JSON format');
        }

        const { type, data } = validation;
        const current = get();

        // If full project state
        if (type === 'full-project') {
          const documents = (data.documents || []).map((doc, idx) => ({
            id: doc.id || nanoid(),
            name: doc.name || `Component ${idx + 1}`,
            rows: migrateRows(sanitizeRows(doc.rows || [])),
          }));
          const fallbackDocs = documents.length > 0 ? documents : [makeDocument('My Component')];
          const activeDocId = (data.activeDocId && fallbackDocs.some((d) => d.id === data.activeDocId))
            ? data.activeDocId
            : fallbackDocs[0].id;
          const activeDoc = fallbackDocs.find((d) => d.id === activeDocId) || fallbackDocs[0];

          set({
            documents: fallbackDocs,
            activeDocId,
            rows: activeDoc.rows,
            selectedId: null,
            selectedType: null,
            _history: { past: [], future: [] },
            ...(data.globalFont ? { globalFont: data.globalFont } : {}),
            ...(Array.isArray(data.customFonts) ? { customFonts: data.customFonts } : {}),
            ...(data.device ? { device: data.device } : {}),
          });

          return {
            success: true,
            type: 'full-project',
            count: fallbackDocs.length,
            message: `Loaded full project with ${fallbackDocs.length} component(s)`,
          };
        }

        // Single document or rows array
        const rawRows = Array.isArray(data.rows) ? data.rows : Array.isArray(data) ? data : [];
        const sanitizedRows = migrateRows(sanitizeRows(rawRows));
        const componentName = docName || data.name || 'Imported Component';

        if (mode === 'new') {
          const newDoc = {
            id: nanoid(),
            name: componentName,
            rows: sanitizedRows,
          };
          const syncedDocs = current.documents.map((d) => (d.id === current.activeDocId ? { ...d, rows: current.rows } : d));
          set({
            documents: [...syncedDocs, newDoc],
            activeDocId: newDoc.id,
            rows: newDoc.rows,
            selectedId: null,
            selectedType: null,
            _history: { past: [], future: [] },
            ...(data.globalFont ? { globalFont: data.globalFont } : {}),
          });

          return {
            success: true,
            type: 'new-document',
            docName: newDoc.name,
            rowsCount: newDoc.rows.length,
            message: `Created new component "${newDoc.name}" with ${newDoc.rows.length} row(s)`,
          };
        }

        // Default: mode === 'replace'
        current._pushHistory();
        const updatedDocs = current.documents.map((d) =>
          d.id === current.activeDocId ? { ...d, name: docName || d.name, rows: sanitizedRows } : d
        );

        set({
          documents: updatedDocs,
          rows: sanitizedRows,
          selectedId: null,
          selectedType: null,
          ...(data.globalFont ? { globalFont: data.globalFont } : {}),
        });

        const activeDoc = updatedDocs.find((d) => d.id === current.activeDocId);
        return {
          success: true,
          type: 'replace',
          docName: activeDoc?.name || 'Component',
          rowsCount: sanitizedRows.length,
          message: `Rendered ${sanitizedRows.length} row(s) to "${activeDoc?.name || 'Component'}"`,
        };
      },

      getExportJson: (scope = 'current') => {
        const { documents, activeDocId, rows, globalFont, customFonts, device, activeTheme, availableThemes } = get();
        const activeDoc = documents.find((d) => d.id === activeDocId) || documents[0] || { name: 'My Component', id: nanoid() };

        if (scope === 'current') {
          return {
            id: activeDoc.id,
            name: activeDoc.name,
            rows,
            globalFont,
            theme: activeTheme,
          };
        }

        const syncedDocs = documents.map((document) => ({
          id: document.id,
          name: document.name,
          rows: document.id === activeDocId ? rows : document.rows,
        }));

        return {
          state: {
            documents: syncedDocs,
            activeDocId,
            rows,
            globalFont,
            customFonts,
            device,
            theme: activeTheme,
            themes: availableThemes,
          },
        };
      },
    }),
    {
      name: 'component-builder-store',
      storage: createJSONStorage(() => userScopedStorage),
      partialize: (state) => {
        const documents = state.documents.map((d) =>
          d.id === state.activeDocId ? { ...d, rows: state.rows } : d
        );

        return {
          documents,
          activeDocId: state.activeDocId,
          publishingResults: state.publishingResults,
          rows: state.rows,
          selectedId: state.selectedId,
          selectedType: state.selectedType,
          device: state.device,
          globalFont: state.globalFont,
          customFonts: state.customFonts,
          activeDbPageId: state.activeDbPageId,
          builderMode: state.builderMode,
          pageMeta: state.pageMeta,
          activeTheme: state.activeTheme,
          availableThemes: state.availableThemes,
        };
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (!state.documents || state.documents.length === 0) {
          state.documents = [makeDocument('My Component')];
        }
        if (!state.activeDocId || !state.documents.find((d) => d.id === state.activeDocId)) {
          state.activeDocId = state.documents[0].id;
        }
        state.documents = state.documents.map((document) => ({ ...document, rows: migrateRows(document.rows) }));
        const active = state.documents.find((d) => d.id === state.activeDocId);
        state.rows = active ? active.rows : [];
        state._history = { past: [], future: [] };
        state.selectedId = null;
        state.selectedType = null;
        state.device = 'desktop';

        if (!state.globalFont) {
          state.globalFont = "'Inter', sans-serif";
        }

        if (!Array.isArray(state.customFonts) || state.customFonts.length === 0) {
          state.customFonts = readStoredCustomFonts();
        }

        if (!state.activeTheme || !state.activeTheme.configJson) {
          state.activeTheme = BUILT_IN_PRESET_THEMES[0];
        } else {
          state.activeTheme.configJson = normalizeThemeConfig(state.activeTheme.configJson);
        }

        state.availableThemes = mergeThemes(state.availableThemes || [], BUILT_IN_PRESET_THEMES);
      },
    }
  )
);



// Recursively regenerates every id in a row subtree so duplicated rows
// never share IDs with their originals — dnd-kit requires all IDs to be
// unique across the entire tree at any given time.
function regenerateIds(row) {
  return {
    ...row,
    id: nanoid(),
    cols: row.cols.map((col) => ({
      ...col,
      id: nanoid(),
      elements: col.elements.map((el) => ({
        ...el,
        id: nanoid(),
        // If this element has nested rows (nest-wrapper / container),
        // recurse into them too so nested layouts also get fresh IDs.
        ...(el.rows ? { rows: el.rows.map(regenerateIds) } : {}),
      })),
    })),
  };
}

// Helper used by getSelectedRow (defined outside store to avoid `require`)
function findRowObject(rows, rowId) {
  for (const row of rows) {
    if (row.id === rowId) return row;
    for (const col of row.cols) {
      for (const el of col.elements) {
        if (el.rows) {
          const found = findRowObject(el.rows, rowId);
          if (found) return found;
        }
      }
    }
  }
  return null;
}

// Ensure activeDocId is set even before persisted state hydrates (SSR-safe default)
if (!useBuilderStore.getState().activeDocId) {
  const docs = useBuilderStore.getState().documents;
  useBuilderStore.setState({ activeDocId: docs[0].id, rows: docs[0].rows });
}

export default useBuilderStore;
export { makeElement, makeRow, defaultElementProps };
