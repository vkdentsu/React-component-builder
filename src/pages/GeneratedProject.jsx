import { useEffect, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { authenticatedFetch } from "../utils/api";
import BrandLogo from "../components/BrandLogo";
import { makeElement, makeRow } from "../store/builderStore";
import { createGeneratedJsxPreviewDocument } from "../utils/generatedJsxPreview";

const getBaseComponentName = (name) =>
    String(name || "GeneratedPage").replace(/(?:JSX|Edit)$/, "") || "GeneratedPage";

function GeneratedProject() {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const pageIdFromUrl = searchParams.get("pageId");

    const buttonStyle = {
        fontSize: "18px",
        fontWeight: "600",
        height: "38px",
        padding: "4px 8px",
        width: "auto",
        minWidth: "160px",
        borderRadius: "12px",
        backgroundColor: "#7c3aed",
        color: "#ffffff",
        border: "none",
        cursor: "pointer",
    };

    const [pageName, setPageName] = useState(
        location.state?.pageName || "GeneratedPage",
    );
    const [copied, setCopied] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isSavingComponent, setIsSavingComponent] = useState(false);
    const [savedJsxComponentId, setSavedJsxComponentId] = useState(
        location.state?.savedJsxComponentId || null,
    );
    const [savedComponentId, setSavedComponentId] = useState(
        location.state?.savedComponentId || null,
    );
    const [builderDocument, setBuilderDocument] = useState(
        location.state?.generatedBuilderDocument || null,
    );
    const [componentSaveMessage, setComponentSaveMessage] = useState("");
    const [componentSaveError, setComponentSaveError] = useState("");
    const [loadedPageId, setLoadedPageId] = useState(null);
    const [saveMessage, setSaveMessage] = useState("");
    const [saveError, setSaveError] = useState("");
    const [jsxContent, setJsxContent] = useState(
        location.state?.generatedJSX || "",
    );
    const isLoadingPage = Boolean(pageIdFromUrl && loadedPageId !== pageIdFromUrl);
    const hasBuilderRows = Array.isArray(builderDocument?.rows) && builderDocument.rows.length > 0;

    useEffect(() => {
        if (!pageIdFromUrl) return undefined;

        let cancelled = false;

        const loadPage = async () => {
            try {
                const response = await authenticatedFetch(`/api/pages/${pageIdFromUrl}`);
                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error?.message || "Failed to load page.");
                }

                const page = result.data;
                if (!page?.id || page.contentJson?.type !== "generated-jsx") {
                    throw new Error("This database page does not contain generated JSX.");
                }

                if (!cancelled) {
                    setPageName(page.contentJson.baseName || getBaseComponentName(page.name));
                    setJsxContent(page.contentJson.jsx || "");
                    setBuilderDocument(
                        Array.isArray(page.contentJson.rows) && page.contentJson.rows.length > 0
                            ? {
                                name: page.contentJson.baseName || getBaseComponentName(page.name),
                                rows: page.contentJson.rows,
                                globalFont: page.contentJson.globalFont || "'Inter', sans-serif",
                                customFonts: Array.isArray(page.contentJson.customFonts)
                                    ? page.contentJson.customFonts
                                    : [],
                            }
                            : null,
                    );
                    setSavedComponentId(page.contentJson.componentId || null);
                    setSaveMessage("Page loaded from the database.");
                    setSaveError("");
                    setLoadedPageId(pageIdFromUrl);
                }
            } catch (error) {
                if (!cancelled) {
                    setSaveError(error.message || "Failed to load page.");
                    setLoadedPageId(pageIdFromUrl);
                }
            }
        };

        loadPage();
        return () => {
            cancelled = true;
        };
    }, [pageIdFromUrl]);

    const handleSave = async () => {
        if (isSaving || !jsxContent.trim() || (pageIdFromUrl && isLoadingPage)) { return; }

        setIsSaving(true);
        setSaveMessage("");
        setSaveError("");

        try {
            const baseName = getBaseComponentName(pageName.trim());
            const componentName = `${baseName}JSX`;
            createGeneratedJsxPreviewDocument(baseName, jsxContent);

            const row = makeRow(1);
            const generatedElement = makeElement("generated-jsx");
            generatedElement.componentName = baseName;
            generatedElement.jsx = jsxContent;
            row.cols[0].elements.push(generatedElement);

            const contentJson = {
                type: "generated-jsx",
                jsx: jsxContent,
                baseName,
                rows: [row],
                globalFont: builderDocument?.globalFont || "'Inter', sans-serif",
                customFonts: Array.isArray(builderDocument?.customFonts)
                    ? builderDocument.customFonts
                    : [],
                device: builderDocument?.device || "desktop",
            };
            const response = await authenticatedFetch(
                savedJsxComponentId
                    ? `/api/components/${savedJsxComponentId}`
                    : "/api/components",
                {
                    method: savedJsxComponentId ? "PATCH" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: componentName, contentJson }),
                },
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error?.message || "Failed to save JSX component.");
            }
            if (!result.data?.id) {
                throw new Error("The API saved the component but did not return its ID.");
            }
            setSavedJsxComponentId(result.data.id);
            setSaveMessage(`JSX saved to components as ${componentName}.`);
            window.dispatchEvent(new Event("components:saved"));
        } catch (error) {
            console.error("Save JSX component error:", error);
            setSaveError(error.message || "Failed to save JSX component.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveComponent = async () => {
        if (
            isSavingComponent ||
            (!jsxContent.trim() && !hasBuilderRows) ||
            (pageIdFromUrl && isLoadingPage)
        ) return;

        setIsSavingComponent(true);
        setComponentSaveMessage("");
        setComponentSaveError("");

        try {
            const componentName = `${getBaseComponentName(pageName.trim())}Edit`;
            let contentJson;
            if (hasBuilderRows) {
                contentJson = {
                    rows: builderDocument.rows,
                    globalFont: builderDocument.globalFont || "'Inter', sans-serif",
                    customFonts: Array.isArray(builderDocument.customFonts)
                        ? builderDocument.customFonts
                        : [],
                    device: builderDocument.device || "desktop",
                };
            } else {
                createGeneratedJsxPreviewDocument(pageName, jsxContent);

                const row = makeRow(1);
                const generatedElement = makeElement("generated-jsx");
                generatedElement.componentName = pageName;
                generatedElement.jsx = jsxContent;
                row.cols[0].elements.push(generatedElement);

                contentJson = {
                    rows: [row],
                    globalFont: "'Inter', sans-serif",
                    customFonts: [],
                    device: "desktop",
                };
            }
            const response = await authenticatedFetch(
                savedComponentId ? `/api/components/${savedComponentId}` : "/api/components",
                {
                    method: savedComponentId ? "PATCH" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name: componentName, contentJson }),
                },
            );
            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error?.message || "Failed to save component.");
            }
            if (!result.data?.id) {
                throw new Error("The API saved the component but did not return its ID.");
            }

            setSavedComponentId(result.data.id);
            setComponentSaveMessage(`Editable component saved to the library as ${componentName}.`);
            window.dispatchEvent(new Event("components:saved"));
        } catch (error) {
            console.error("Save design component error:", error);
            setComponentSaveError(error.message || "Failed to save component.");
        } finally {
            setIsSavingComponent(false);
        }
    };

    const handleDownload = () => {
        const blob = new Blob([jsxContent], {
            type: "text/javascript",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${pageName}.jsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(jsxContent);
            setCopied(true);
            setTimeout(() => {
                setCopied(false);
            }, 3000);
        } catch (error) {
            console.error(error);
        }
    };

    const handlePreview = () => {
        navigate("/preview", {
            state: {
                pageName,
                generatedJSX: jsxContent,
            },
        });
    };

    return (
        <div
            style={{
                maxWidth: "1200px",
                minHeight: "100vh",
                margin: "0 auto",
                display: "flex",
                flexDirection: "column",
            }}
        >
            <div
                style={{
                    padding: "60px 40px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        marginBottom: "48px",
                        width: "100%"
                    }}
                >
                    <BrandLogo />
                </div>
                <div
                    style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        width: "100%"
                    }}
                >
                    <div
                        style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: "8px",
                            width: "100%"
                        }}
                    >
                        <p
                            style={{
                                marginBottom: "4px",
                                marginLeft: "2px",
                                fontSize: "18px",
                            }}
                        >
                            {pageName}.jsx
                        </p>
                        <div
                            style={{
                                display: "flex",
                                gap: "10px",
                                flexWrap: "wrap",
                                justifyContent: "flex-end",
                            }}
                        >
                            <button
                                onClick={handlePreview}
                                style={{
                                    ...buttonStyle,
                                }}
                            >
                                Preview
                            </button>
                            <button
                                onClick={handleCopy}
                                style={{
                                    ...buttonStyle,
                                    backgroundColor: copied ? "#16a34a" : "#080808",
                                    color: "#d7d7d7",
                                }}
                            >
                                {copied ? "Copied" : "Copy"}
                            </button>
                            <button
                                onClick={handleDownload}
                                style={{
                                    ...buttonStyle,
                                    backgroundColor: "#2563eb",
                                    color: "#d7d7d7",
                                }}
                            >
                                Download JSX
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={isSaving || !jsxContent.trim() || (Boolean(pageIdFromUrl) && isLoadingPage)}
                                style={{
                                    ...buttonStyle,
                                    backgroundColor: "#16a34a",
                                    color: "#fff",
                                    opacity: isSaving || !jsxContent.trim() || (Boolean(pageIdFromUrl) && isLoadingPage) ? 0.7 : 1,
                                    cursor: isSaving || !jsxContent.trim() || (Boolean(pageIdFromUrl) && isLoadingPage) ? "wait" : "pointer",
                                }}
                            >
                                {pageIdFromUrl && isLoadingPage
                                    ? "Loading..."
                                    : isSaving
                                      ? "Saving..."
                                      : savedJsxComponentId
                                        ? "Update JSX"
                                        : "Save as JSX"}
                            </button>
                            <button
                                onClick={handleSaveComponent}
                                disabled={isSavingComponent || (!jsxContent.trim() && !hasBuilderRows) || (Boolean(pageIdFromUrl) && isLoadingPage)}
                                style={{
                                    ...buttonStyle,
                                    backgroundColor: "#0f766e",
                                    color: "#fff",
                                    opacity: isSavingComponent || (!jsxContent.trim() && !hasBuilderRows) || (Boolean(pageIdFromUrl) && isLoadingPage) ? 0.7 : 1,
                                    cursor: isSavingComponent || (!jsxContent.trim() && !hasBuilderRows) || (Boolean(pageIdFromUrl) && isLoadingPage) ? "wait" : "pointer",
                                }}
                            >
                                {isSavingComponent
                                    ? "Saving Component..."
                                    : savedComponentId
                                      ? "Update Component"
                                      : "Save as Component"}
                            </button>
                        </div>
                    </div>
                    {(componentSaveMessage || componentSaveError) && (
                        <p
                            role={componentSaveError ? "alert" : "status"}
                            style={{
                                color: componentSaveError ? "#dc2626" : "#16a34a",
                                margin: "0",
                            }}
                        >
                            {componentSaveError || componentSaveMessage}
                        </p>
                    )}
                    {(saveMessage || saveError) && (
                        <p
                            role={saveError ? "alert" : "status"}
                            style={{
                                color: saveError ? "#dc2626" : "#16a34a",
                                margin: "0",
                            }}
                        >
                            {saveError || saveMessage}
                        </p>
                    )}
                    <div
                        style={{
                            background: "#080808",
                            borderRadius: "12px",
                            padding: "25px",
                            height: "auto",
                            maxHeight: "400px",
                            width: "100%",
                            overflow: "auto",
                            boxShadow: "0 8px 25px rgba(0,0,0,.15)",
                        }}
                    >
                        <pre
                            style={{
                                margin: 0,
                                color: "#d7d7d7",
                                fontSize: "16px",
                                lineHeight: "1.2",
                                whiteSpace: "pre",
                            }}
                        >
                            <code>{jsxContent}</code>
                        </pre>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default GeneratedProject;