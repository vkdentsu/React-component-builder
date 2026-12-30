import { clearAuthSession, getAuthToken, hasUnexpiredAuthToken } from "./auth";
import { validateAiJsx, validateAiLayout, validateAiTheme } from "./aiValidation";

const AI_REQUEST_TIMEOUT_MS = 60_000;
const DESIGN_CONVERSION_TIMEOUT_MS = 180_000;

function getApiErrorMessage(error, fallbackMessage) {
    if (typeof error === "string" && error.trim()) return error;
    if (typeof error?.message === "string" && error.message.trim()) return error.message;
    return fallbackMessage;
}

function addResponseDetails(error, response, data) {
    error.status = response.status;
    if (typeof data?.error?.code === "string") {
        error.code = data.error.code;
    }
    if (typeof data?.error?.status === "string") {
        error.aiStatus = data.error.status;
    }
    if (typeof data?.error?.nonAiAlternative === "string") {
        error.nonAiAlternative = data.error.nonAiAlternative;
    }
    if (
        data?.error?.code === "AI_DISABLED"
        || data?.error?.code === "AI_FEATURE_DISABLED"
        || data?.error?.code === "AI_LIMIT_REACHED"
        || data?.error?.code === "AI_UNAVAILABLE"
    ) {
        window.dispatchEvent(new Event("ai:config-updated"));
    }
    return error;
}

export function shouldFallbackToManual(error) {
    return error?.code === "AI_DISABLED"
        || error?.code === "AI_FEATURE_DISABLED"
        || error?.code === "AI_LIMIT_REACHED"
        || error?.code === "AI_UNAVAILABLE"
        || error?.status === 408
        || error?.status === 429
        || (typeof error?.status !== "number")
        || error.status >= 500;
}

async function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            if (typeof reader.result !== "string") {
                reject(new Error("Failed to read image."));
                return;
            }

            const base64 = reader.result.split(",")[1];

            if (!base64) {
                reject(new Error("Failed to convert image."));
                return;
            }

            resolve(base64);
        };

        reader.onerror = () => {
            reject(new Error("Failed to read image file."));
        };

        reader.readAsDataURL(file);
    });
}

async function authenticatedAiFetch(path, options, timeoutMs = AI_REQUEST_TIMEOUT_MS) {
    const token = getAuthToken();
    if (!token || !hasUnexpiredAuthToken()) {
        clearAuthSession();
        window.dispatchEvent(new Event("auth:unauthorized"));
        throw new Error("Please sign in to use AI generation.");
    }

    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

    let response;
    try {
        response = await fetch(path, { ...options, headers, signal: controller.signal });
    } catch (fetchError) {
        if (fetchError?.name === "AbortError") {
            const timeoutError = new Error("AI request timed out. Your work has been preserved — please retry or continue manually.");
            timeoutError.status = 408;
            timeoutError.code = "AI_UNAVAILABLE";
            throw timeoutError;
        }
        const networkError = new Error("Could not reach the AI service. Your work has been preserved — please retry or continue manually.");
        networkError.code = "AI_UNAVAILABLE";
        throw networkError;
    } finally {
        window.clearTimeout(timeoutId);
    }

    if (response.status === 401) {
        const errorBody = await response.clone().json().catch(() => null);
        if (errorBody?.error?.code !== "UNAUTHORIZED") {
            return response;
        }
        clearAuthSession();
        window.dispatchEvent(new Event("auth:unauthorized"));
    }
    return response;
}

export async function convertDesignToJSX(
    pageName,
    desktopFile,
    mobileFile
) {
    const desktopImage = desktopFile
        ? {
            data: await fileToBase64(desktopFile),
            mime_type: desktopFile.type,
        }
        : null;

    const mobileImage = mobileFile
        ? {
            data: await fileToBase64(mobileFile),
            mime_type: mobileFile.type,
        }
        : null;

    const response = await authenticatedAiFetch("/api/generate", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            pageName,
            desktopImage,
            mobileImage,
        }),
    }, DESIGN_CONVERSION_TIMEOUT_MS);

    const data = await response.json();

    if (!response.ok) {
        throw addResponseDetails(
            new Error(getApiErrorMessage(data?.error, "AI generation failed.")),
            response,
            data,
        );
    }

    if (!data?.code) {
        throw new Error("Backend returned empty JSX code.");
    }

    const jsxValidation = validateAiJsx(data.code, 12_000_000);
    if (!jsxValidation.valid) {
        const invalidError = new Error(`Generated JSX failed safety validation: ${jsxValidation.errors.join(" ")}`);
        invalidError.code = "AI_OUTPUT_INVALID";
        throw invalidError;
    }

    window.dispatchEvent(new Event("ai:config-updated"));
    return data.code;
}

export async function generateBuilderFromPrompt(prompt) {
    const response = await authenticatedAiFetch("/api/generate-from-prompt", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt }),
    });

    const data = await response.json();

    if (!response.ok) {
        throw addResponseDetails(
            new Error(getApiErrorMessage(data?.error, "AI generation failed.")),
            response,
            data,
        );
    }

    const layoutValidation = validateAiLayout(data?.data);
    if (!layoutValidation.valid) {
        throw new Error(`Gemini returned an invalid builder layout: ${layoutValidation.errors.join(" ")}`);
    }

    window.dispatchEvent(new Event("ai:config-updated"));
    return {
        ...data.data,
        _validationWarnings: [
            ...(Array.isArray(data?.validation?.warnings) ? data.validation.warnings : []),
            ...layoutValidation.warnings,
        ],
    };
}

async function requestPageAssistant(page, context = {}) {
    const response = await authenticatedAiFetch("/api/analyze-page", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            pageName: page.pageName,
            rows: page.rows,
            globalFont: page.globalFont,
            theme: page.theme,
            ...context,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        throw addResponseDetails(
            new Error(getApiErrorMessage(data?.error, "Could not review this page.")),
            response,
            data,
        );
    }

    if (!Array.isArray(data?.data?.findings)) {
        throw new Error("Gemini returned invalid page-review results.");
    }

    window.dispatchEvent(new Event("ai:config-updated"));
    return data.data;
}

export async function analyzeBuilderPage(page) {
    const result = await requestPageAssistant(page);
    return result.findings;
}

export async function sendBuilderPagePrompt(page, prompt, sourcePrompt, conversation) {
    const result = await requestPageAssistant(page, {
        prompt,
        sourcePrompt,
        conversation,
    });
    return {
        message: result.message || "I reviewed your request.",
        findings: result.findings,
    };
}

export async function generateBuilderFromDesign(
    pageName,
    desktopFile,
    mobileFile,
    timeoutMs = AI_REQUEST_TIMEOUT_MS,
) {
    if (!desktopFile) {
        throw new Error("A desktop design image is required.");
    }

    const desktopImage = {
        data: await fileToBase64(desktopFile),
        mime_type: desktopFile.type,
    };
    const mobileImage = mobileFile
        ? {
            data: await fileToBase64(mobileFile),
            mime_type: mobileFile.type,
        }
        : null;

    const response = await authenticatedAiFetch("/api/generate-from-prompt", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            prompt: `Recreate the uploaded design as an editable Component Builder page named "${pageName}". Match the visual structure, content, colors, spacing, and typography as closely as possible.`,
            pageName: pageName.slice(0, 100),
            desktopImage,
            mobileImage,
        }),
    }, timeoutMs);

    const data = await response.json();

    if (!response.ok) {
        throw addResponseDetails(
            new Error(getApiErrorMessage(
                data?.error,
                "Could not create an editable page from this design.",
            )),
            response,
            data,
        );
    }

    const designLayoutValidation = validateAiLayout(data?.data);
    if (!designLayoutValidation.valid) {
        throw new Error(`Gemini returned an invalid builder layout: ${designLayoutValidation.errors.join(" ")}`);
    }

    window.dispatchEvent(new Event("ai:config-updated"));
    return {
        ...data.data,
        _validationWarnings: [
            ...(Array.isArray(data?.validation?.warnings) ? data.validation.warnings : []),
            ...designLayoutValidation.warnings,
        ],
    };
}

export async function generateAiThemes({
    prompt = "",
    style = "auto",
    purpose = "",
    variationsCount = 3,
    referenceFile = null,
} = {}) {
    const referenceImage = referenceFile
        ? {
            data: await fileToBase64(referenceFile),
            mime_type: referenceFile.type,
        }
        : null;

    const response = await authenticatedAiFetch("/api/generate-theme", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            prompt,
            style,
            purpose,
            variationsCount,
            referenceImage,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        throw addResponseDetails(
            new Error(getApiErrorMessage(data?.error, "AI theme generation failed.")),
            response,
            data,
        );
    }

    if (!Array.isArray(data?.data?.variations) || data.data.variations.length === 0) {
        throw new Error("Gemini returned no theme variations.");
    }

    const validVariations = data.data.variations.filter((variation) => validateAiTheme(variation).valid);
    if (validVariations.length === 0) {
        throw new Error("Generated themes failed validation. Please try again or create a theme manually.");
    }

    window.dispatchEvent(new Event("ai:config-updated"));
    return {
        ...data.data,
        variations: validVariations,
        _validationWarnings: Array.isArray(data?.validation?.warnings) ? data.validation.warnings : [],
    };
}
