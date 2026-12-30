export function buildDesignToJsxPrompt(pageName) {
    return `
You are an expert React frontend developer.

Analyze the complete uploaded desktop/mobile website design.
Convert the entire uploaded design into a functional React JSX component.

Component name: ${pageName}

STRICT OUTPUT:
1. Return ONLY complete JSX code.
2. No markdown fences.
3. No explanation.
4. No code before or after the component.
5. No external imports.
6. No external components, packages, CSS, fonts, icons, or URLs.

ENTIRE DESIGN:
1. Include the complete visible design: header, navigation, main content, sidebars, cards, forms, banners, footer, and any other visible section.
2. Preserve every visible text value, element count, order, spacing, alignment, width, height, border, radius, shadow, color, background, typography, and responsive behavior.
3. Do not remove header/footer/navigation.
4. Do not add headings, sections, controls, text, or decorative elements that are not visible.
5. If desktop and mobile designs are provided, use both to create responsive behavior.

SELF-CONTAINED JSX STRUCTURE:
The entire JSX file must contain all CSS, content, assets, and JSX.

Use these top-level blocks in this exact order:

const Assets = {
    // Every image, logo, icon, SVG, photo, and media source.
    // Use inline SVG data URIs or inline SVG JSX only.
};

const Content = {
    // Every visible authorable text value.
    // Headings, paragraphs, labels, links, buttons, alt text, placeholders.
};

const Style = {
    css: \`
        /* All CSS for the component goes here.
           Use custom semantic class names only.
           Use media queries for desktop/mobile behavior.
           Write normal CSS, not Tailwind/utility CSS. */
    \`,
};

function MainBlock() {
    return (
        <>
            <style>{Style.css}</style>
            {/* Real semantic React DOM with custom className values */}
        </>
    );
}

export default function ${pageName}() {
    return <MainBlock />;
}

CSS RULES:
1. All CSS must be written inside the JSX file.
2. Put all CSS in Style.css.
3. Render <style>{Style.css}</style> inside MainBlock.
4. Use normal handwritten CSS selectors and custom semantic class names.
5. Do not use Tailwind.
6. Do not use Tailwind utility classes such as flex, grid, p-4, px-2, m-4, w-full, h-screen, text-xl, bg-blue-500, rounded-lg, md:flex, lg:grid, hover:bg-*, or any similar utility strings.
7. Do not use className values containing Tailwind utility tokens.
8. Do not use external CSS files, CSS modules, or CSS-in-JS libraries.
9. Do not use external stylesheets.
10. Use CSS media queries in Style.css for desktop/mobile responsive behavior.
11. CSS must be complete and hardcoded for the uploaded design.
12. Do not rely on the host project's Tailwind configuration or existing CSS.

CONTENT/ASSETS:
1. Every visible text value must come from Content.
2. Every image/logo/icon/media source must come from Assets.
3. Use inline SVG data URIs or inline SVG JSX inside Assets.
4. Do not use remote HTTPS URLs.
5. Do not use remote placeholder URLs.
6. If original raster assets are unavailable, recreate a visually close inline SVG approximation inside Assets.
7. Keep alt text authorable through Content.

DOM:
1. Use real semantic React DOM elements: main, header, nav, section, article, aside, footer, form, label, input, button, img, svg, h1-h6, p, ul, li, a.
2. Use custom semantic className values matching CSS selectors in Style.css.
3. Do not use className="flex", className="grid", or Tailwind utility class strings.
4. Use standard React JSX.
5. Component must be directly usable in React.

FINAL REQUIREMENT:
The generated JSX must contain all CSS, content, assets, and DOM in the same file.
No Tailwind and no external library.
`;
}
