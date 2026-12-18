import { useEffect, useMemo, useRef, useState } from "react";
import { createGeneratedJsxPreviewDocument } from "../utils/generatedJsxPreview";

export default function GeneratedJsxPreview({ componentName, jsx, componentProps }) {
    const iframeRef = useRef(null);
    const [previewHeight, setPreviewHeight] = useState(560);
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

    useEffect(() => {
        const handleMessage = (event) => {
            if (event.source !== iframeRef.current?.contentWindow) return;
            if (event.data?.type !== "generated-jsx-preview-resize") return;
            if (!Number.isFinite(event.data.height)) return;
            setPreviewHeight(Math.max(1, Math.ceil(event.data.height)));
        };

        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, []);

    if (error) {
        return (
            <div role="alert" className="rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {error}
            </div>
        );
    }

    return (
        <iframe
            ref={iframeRef}
            title={`${componentName || "Generated"} component`}
            sandbox="allow-scripts"
            srcDoc={document}
            tabIndex={-1}
            style={{
                display: "block",
                width: "100%",
                height: `${previewHeight}px`,
                border: 0,
                pointerEvents: "none",
                background: "#fff",
            }}
        />
    );
}
