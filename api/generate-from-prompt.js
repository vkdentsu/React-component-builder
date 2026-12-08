import { GoogleGenAI } from "@google/genai";
import requireAuthenticatedUser from "./requireAuthenticatedUser.js";

const ALLOWED_ELEMENT_TYPES = new Set([
    "button",
    "text",
    "radio",
    "checkbox",
    "heading",
    "input",
    "image",
    "card",
    "badge",
    "alert",
    "toggle",
    "divider",
    "loader",
    "modal",
    "popover",
    "navbar",
    "hero",
    "formgroup",
    "footer",
]);
const MAX_PROMPT_LENGTH = 4000;
const MAX_ROWS = 24;
const MAX_ELEMENTS = 100;
const MAX_LAYOUT_LENGTH = 100_000;

function extractJson(text) {
    const trimmed = text.trim();
    const withoutFence = trimmed
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();
    return JSON.parse(withoutFence);
}

function validateLayout(layout) {
    if (
        !layout ||
        typeof layout !== "object" ||
        !Array.isArray(layout.rows) ||
        layout.rows.length === 0 ||
        layout.rows.length > MAX_ROWS
    ) {
        throw new Error("Gemini returned an invalid page layout.");
    }

    if (JSON.stringify(layout).length > MAX_LAYOUT_LENGTH) {
        throw new Error("Gemini returned a page layout that is too large.");
    }

    let elementCount = 0;
    for (const row of layout.rows) {
        if (!row || typeof row !== "object" || !Array.isArray(row.cols) || row.cols.length < 1 || row.cols.length > 4) {
            throw new Error("Gemini returned an invalid row structure.");
        }

        for (const column of row.cols) {
            if (!column || typeof column !== "object" || !Array.isArray(column.elements)) {
                throw new Error("Gemini returned an invalid column structure.");
            }

            for (const element of column.elements) {
                elementCount += 1;
                if (
                    !element ||
                    typeof element !== "object" ||
                    !ALLOWED_ELEMENT_TYPES.has(element.type)
                ) {
                    throw new Error("Gemini returned an unsupported builder element.");
                }
            }
        }
    }

    if (elementCount === 0 || elementCount > MAX_ELEMENTS) {
        throw new Error("Gemini returned an invalid number of page elements.");
    }
}

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed." });
    }

    if (!(await requireAuthenticatedUser(req, res))) return;

    const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!prompt) {
        return res.status(400).json({ error: "A page description is required." });
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
        return res.status(400).json({ error: `Page description must be ${MAX_PROMPT_LENGTH} characters or fewer.` });
    }
    const { desktopImage, mobileImage } = req.body || {};
    const pageName = req.body?.pageName;
    if (pageName !== undefined && (typeof pageName !== "string" || pageName.length > 100)) {
        return res.status(400).json({ error: "Page name must be text with 100 characters or fewer." });
    }
    for (const [label, image] of [["Desktop", desktopImage], ["Mobile", mobileImage]]) {
        if (image === undefined || image === null) continue;
        if (
            typeof image !== "object" ||
            Array.isArray(image) ||
            typeof image.data !== "string" ||
            !image.data ||
            !["image/png", "image/jpeg", "image/webp"].includes(image.mime_type)
        ) {
            return res.status(400).json({ error: `${label} design image must be PNG, JPEG, or WebP.` });
        }
    }
    if (mobileImage?.data && !desktopImage?.data) {
        return res.status(400).json({ error: "A desktop design image is required when a mobile design image is provided." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        console.error("GEMINI_API_KEY is missing.");
        return res.status(500).json({ error: "Gemini is not configured on the server." });
    }

    try {
        const ai = new GoogleGenAI({ apiKey });
        const imageBased = Boolean(desktopImage?.data);
        const input = [];
        for (const image of [desktopImage, mobileImage]) {
            if (image?.data && image?.mime_type) {
                input.push({
                    type: "image",
                    data: image.data,
                    mime_type: image.mime_type,
                });
            }
        }
        input.push({
            type: "text",
            text: `${imageBased
                ? `Create a polished, responsive, editable Component Builder page from the uploaded design image${mobileImage?.data ? "s" : ""}. Match its visible structure, content, colors, spacing, and typography as closely as possible.`
                : "Create a polished, responsive landing page from the user's brief below."}

Page name: ${typeof pageName === "string" && pageName.trim() ? pageName.trim() : "AI Generated Page"}

User brief:
${prompt}

Return ONLY valid JSON with this shape:
{"name":"Short page name","rows":[{"gap":{"desktop":4,"tablet":3,"mobile":2},"stackOnMobile":true,"verticalPadding":{"desktop":2,"tablet":2,"mobile":2},"horizontalPadding":{"desktop":4,"tablet":3,"mobile":2},"cols":[{"flex":1,"elements":[{"type":"hero","title":"...","subtitle":"...","ctaLabel":"...","bg":"#...","align":"center"}]}]}]}

The JSON is imported directly into this app's visual Component Builder. Use only these editable element types: navbar, hero, heading, text, button, image, card, badge, divider, formgroup, footer, alert, checkbox, radio, input, toggle, loader, modal, popover.
Each row must have a cols array (1 to 4 columns); each column must have an elements array. Use the existing element fields: navbar (brand, links, bg, color), hero (title, subtitle, ctaLabel, ctaBg, ctaColor, bg, align, titleColor, subtitleColor, minHeight, verticalPadding, horizontalPadding), heading (label, color, fontSize, fontWeight, align), text (label, color, fontSize, fontWeight, align), button (label, bg, color, fontSize, rounded, padding), image (src, alt, rounded, objectFit), card (title, subtitle, image, bg, ctaLabel, ctaBg, ctaColor), badge (label, bg, color), footer (brand, description, links, bg, color, copyright). For responsive typography, use objects with desktop, tablet, and mobile numeric values. Use standard CSS colors and safe HTTPS image URLs or leave images empty.
${imageBased
                ? "Recreate the visible page sections from the design."
                : "Create a complete page with navigation/header, hero, useful sections relevant to the brief, and a footer when appropriate. Use brief-specific copy rather than placeholders."}
Keep the sections concise and visually coherent. Do not output JSX, HTML, CSS, markdown, code fences, or explanation.`,
        });
        const interaction = await ai.interactions.create({
            model: "gemini-3.6-flash",
            input,
        });

        if (!interaction.output_text) {
            throw new Error("Gemini returned an empty response.");
        }

        const layout = extractJson(interaction.output_text);
        validateLayout(layout);

        const name = typeof layout.name === "string" && layout.name.trim()
            ? layout.name.trim().slice(0, 100)
            : "AI Generated Page";

        return res.status(200).json({
            success: true,
            data: { name, rows: layout.rows },
        });
    } catch (error) {
        console.error(
            "Gemini prompt generation error:",
            error?.status || "",
            error?.message || "Unknown error"
        );

        const status = Number(error?.status) || 502;
        return res.status(status).json({
            error: status === 429
                ? "Gemini quota reached. Please try again later."
                : "Gemini could not create a valid page. Please revise the prompt and try again.",
        });
    }
}
