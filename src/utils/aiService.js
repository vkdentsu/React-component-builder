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

    const response = await fetch("/api/generate", {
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
        const error = new Error(
            data?.error || "AI generation failed."
        );

        error.status = response.status;
        throw error;
    }

    if (!data?.code) {
        throw new Error("Backend returned empty JSX code.");
    }

    return data.code;
}

export async function generateBuilderFromPrompt(prompt) {
    const response = await fetch("/api/generate-from-prompt", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ prompt }),
    });

    const data = await response.json();

    if (!response.ok) {
        const error = new Error(
            data?.error || "AI generation failed."
        );

        error.status = response.status;
        throw error;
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

    const response = await fetch("/api/generate-from-prompt", {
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
        const error = new Error(
            data?.error || "Could not create an editable page from this design."
        );

        error.status = response.status;
        throw error;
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
