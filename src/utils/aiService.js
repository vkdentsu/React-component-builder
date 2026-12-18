import { clearAuthSession, getAuthToken, hasUnexpiredAuthToken } from "./auth";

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
    return error;
}

export function shouldFallbackToManual(error) {
    return error?.code === "AI_DISABLED"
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

async function authenticatedAiFetch(path, options) {
    const token = getAuthToken();
    if (!token || !hasUnexpiredAuthToken()) {
        clearAuthSession();
        window.dispatchEvent(new Event("auth:unauthorized"));
        throw new Error("Please sign in to use AI generation.");
    }

    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);

    const response = await fetch(path, { ...options, headers });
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
    });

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

    if (
        !data?.data?.name ||
        !Array.isArray(data.data.rows) ||
        data.data.rows.length === 0
    ) {
        throw new Error("Gemini returned an invalid builder layout.");
    }

    return data.data;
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

export async function generateBuilderFromDesign(pageName, desktopFile, mobileFile) {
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
    });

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

    if (
        !data?.data?.name ||
        !Array.isArray(data.data.rows) ||
        data.data.rows.length === 0
    ) {
        throw new Error("Gemini returned an invalid builder layout.");
    }

    return data.data;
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

    return data.data;
}
