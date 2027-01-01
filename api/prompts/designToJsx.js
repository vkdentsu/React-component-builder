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

const NonAuthorableAssets = {
    // Secondary/non-authorable images, logos, icons, SVGs, photos, and media.
    // Use inline SVG data URIs or inline SVG JSX only.
    // Do not put the primary authorable image here unless it is also used as the fallback.
};

const NonAuthorableContent = {
    // Secondary/non-authorable text only.
    // Navigation links, footer links, labels, badges, repeated microcopy,
    // social labels, decorative text, and icon glyphs.
};

const Style = {
    css: \`
        /* All CSS for the component goes here.
           Use custom semantic class names only.
           Use media queries for desktop/mobile behavior.
           Write normal CSS, not Tailwind/utility CSS. */
    \`,
};

function MainBlock({
    mainHeading,
    mainDescription,
    mainCta,
    mainImage,
    mainImageAlt,
    mainItems,
}) {
    return (
        <>
            <style>{Style.css}</style>
            {/* Real semantic React DOM with custom className values */}
        </>
    );
}

export default function ${pageName}({
    mainHeading = "Primary heading from the design",
    mainDescription = "Primary description from the design",
    mainCta = "Primary CTA from the design",
    mainImage = "",
    mainImageAlt = "Primary image description from the design",
    mainItems = [],
}) {
    return (
        <MainBlock
            mainHeading={mainHeading}
            mainDescription={mainDescription}
            mainCta={mainCta}
            mainImage={mainImage}
            mainImageAlt={mainImageAlt}
            mainItems={mainItems}
        />
    );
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

PRIMARY AUTHORABLE CONTENT/ASSETS:
1. Analyze the design first. Decide which text is primary user-facing content and which text is secondary/decorative.
2. Expose only primary user-facing content as component props.
3. Use semantic props for the selected primary content:
   - mainHeading for the design's primary heading/title.
   - mainDescription for the design's primary paragraph/description.
   - mainCta for the primary button/link CTA.
   - mainItems for repeated primary content such as team members, product cards, feature cards, testimonials, or pricing items.
   - mainImage for the primary content image/photo/illustration.
   - mainImageAlt for the primary image alt text.
4. Do not expose every visible text as a prop.
5. Do not expose navigation links, footer links, badges, repeated labels, social labels, icon glyphs, decorative microcopy, or secondary card text as props.
6. Do not expose logos, icons, social symbols, decorative thumbnails, background patterns, or icon-only buttons as image props.
7. For repeated primary content, use mainItems as a structured array of objects. Keep only primary user-facing fields in each object. Do not include icon glyphs or decorative labels.
8. If the design has no primary CTA, set mainCta to an empty string.
9. If the design has no primary image, set mainImage to an empty string and use a visually appropriate non-authorable fallback.
10. If the design has repeated primary cards/people/products, mainItems should contain their primary names, titles, descriptions, and primary media URLs. Do not put every visible text into mainItems.
11. Main image prop behavior:
    - mainImage defaults to "".
    - JSX uses src={mainImage || NonAuthorableAssets.mainImage}.
    - The fallback is the primary image recreated inline.
12. Primary text prop behavior:
    - Use props directly in the primary heading/description/CTA JSX.
    - Keep default values equal to the exact primary text visible in the uploaded design.
13. Secondary/non-authorable text:
    - Hardcode it directly in JSX or place it in NonAuthorableContent.
    - Mark each secondary text element with data-authorable="false".
14. Secondary/non-authorable media:
    - Put it in NonAuthorableAssets.
    - Mark secondary image/icon elements with data-authorable="false".
15. Use inline SVG data URIs or inline SVG JSX only.
16. Do not use remote HTTPS URLs.
17. Do not use remote placeholder URLs.
18. If original raster assets are unavailable, recreate a visually close inline SVG approximation.
19. Keep primary image alt text authorable through mainImageAlt.

DOM:
1. Use real semantic React DOM elements: main, header, nav, section, article, aside, footer, form, label, input, button, img, svg, h1-h6, p, ul, li, a.
2. Use custom semantic className values matching CSS selectors in Style.css.
3. Do not use className="flex", className="grid", or Tailwind utility class strings.
4. Use standard React JSX.
5. Component must be directly usable in React.
6. Primary authorable props must be declared on the exported component function and passed into MainBlock.
7. Secondary text/media must never be declared as component props.

FINAL REQUIREMENT:
The generated JSX must contain all CSS, content, assets, and DOM in the same file.
No Tailwind and no external library.
`;
}
