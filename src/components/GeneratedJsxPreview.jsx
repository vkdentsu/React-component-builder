import { useMemo } from "react";
import { createGeneratedJsxPreviewDocument } from "../utils/generatedJsxPreview";

export default function GeneratedJsxPreview({ componentName, jsx, componentProps }) {
    const { document, error } = useMemo(() => {
        try {
            return {
                document: createGeneratedJsxPreviewDocument(componentName, jsx, componentProps),
                error: "",
            };
        } catch (previewError) {
            return {
                document: "",
                error: previewError.message || "Unable to compile the generated JSX.",
            };
        }
    }, [componentName, jsx, componentProps]);

    if (error) {
        return (
            <div role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {error}
            </div>
        );
    }

    return (
        <iframe
            title={`${componentName || "Generated"} component`}
            sandbox="allow-scripts"
            srcDoc={document}
            tabIndex={-1}
            style={{
                display: "block",
                width: "100%",
                height: "560px",
                border: 0,
                pointerEvents: "none",
                background: "#fff",
            }}
        />
    );
}
