import * as Babel from "@babel/standalone";

export function createGeneratedJsxPreviewDocument(pageName, generatedJSX, componentProps = {}) {
    if (!generatedJSX) {
        throw new Error("No generated JSX content found.");
    }

    let source = generatedJSX;
    const reactImports = [];

    source = source.replace(
        /^\s*import\s+(.+?)\s+from\s+["']react["'];?\s*$/gm,
        (match, imports) => {
            reactImports.push(imports);
            return "";
        }
    );
    source = source.replace(
        /^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm,
        ""
    );
    source = source.replace(/^\s*export\s+default\s+/gm, "");
    source = source.replace(/^\s*export\s+/gm, "");

    const hookNames = [...new Set(reactImports.flatMap((imports) => {
        const match = imports.match(/\{([\s\S]*?)\}/);
        return match
            ? match[1]
                .split(",")
                .map((item) => item.trim().split(/\s+as\s+/)[0].trim())
                .filter(Boolean)
            : [];
    }))];
    const hookSetup = hookNames.length > 0
        ? `const { ${hookNames.join(", ")} } = React;`
        : "";

    const result = Babel.transform(source, {
        presets: [["react", { runtime: "classic" }]],
        filename: "GeneratedComponent.jsx",
    });

    const safePageName = String(pageName || "").replace(/[^a-zA-Z0-9_$]/g, "");
    if (!safePageName) {
        throw new Error("Invalid component name.");
    }
    const safeComponentProps = componentProps
        && typeof componentProps === "object"
        && !Array.isArray(componentProps)
        ? componentProps
        : {};

    const runtimeCode = `
        ${hookSetup}
        ${result.code}

        if (typeof ${safePageName} === "undefined") {
            throw new Error("Component '${safePageName}' was not found.");
        }

        const root = ReactDOM.createRoot(document.getElementById("root"));
        root.render(React.createElement(
            ${safePageName},
            JSON.parse(${JSON.stringify(JSON.stringify(safeComponentProps))})
        ));
    `;
    const safeRuntimeCode = JSON.stringify(runtimeCode).replace(/</g, "\\u003c");

    return `<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        * { box-sizing: border-box; }
        html, body { margin: 0; padding: 0; width: 100%; }
        body { background: #ffffff; font-family: Arial, Helvetica, sans-serif; }
        #root { width: 100%; }
    </style>
</head>
<body>
    <div id="root"></div>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script>
        try {
            const runComponent = new Function("React", "ReactDOM", ${safeRuntimeCode});
            runComponent(React, ReactDOM);
        } catch (error) {
            console.error("Generated component error:", error);
            const root = document.getElementById("root");
            root.innerHTML = "";
            const container = document.createElement("div");
            container.style.cssText = "padding:30px;font-family:Arial;color:#b91c1c";
            const title = document.createElement("h2");
            title.textContent = "Preview Error";
            const message = document.createElement("pre");
            message.style.cssText = "white-space:pre-wrap;background:#fef2f2;padding:20px;border-radius:8px";
            message.textContent = error.stack || error.message;
            container.append(title, message);
            root.appendChild(container);
        }

        const previewRoot = document.getElementById("root");
        const reportPreviewHeight = () => {
            const height = Math.ceil(Math.max(
                previewRoot.scrollHeight,
                previewRoot.offsetHeight,
                previewRoot.getBoundingClientRect().height
            ));
            window.parent.postMessage({
                type: "generated-jsx-preview-resize",
                height
            }, "*");
        };
        new ResizeObserver(reportPreviewHeight).observe(previewRoot);
        new MutationObserver(reportPreviewHeight).observe(previewRoot, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true
        });
        previewRoot.addEventListener("load", reportPreviewHeight, true);
        window.addEventListener("load", reportPreviewHeight);
        requestAnimationFrame(() => requestAnimationFrame(reportPreviewHeight));
    </script>
</body>
</html>`;
}
