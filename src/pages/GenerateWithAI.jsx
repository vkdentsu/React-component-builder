import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  LoaderCircle,
  Save,
  Sparkles,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import PreviewModal from "../components/PreviewModal";
import { authenticatedFetch } from "../utils/api";
import { generateBuilderFromPrompt } from "../utils/aiService";
import { generateJSX } from "../utils/codeGen";
import { makeElement, makeRow } from "../store/builderStore";

const MAX_PROMPT_LENGTH = 4000;

export default function GenerateWithAI() {
  const location = useLocation();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [submittedPrompt, setSubmittedPrompt] = useState("");
  const [generatedDocument, setGeneratedDocument] = useState(null);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingJsx, setIsSavingJsx] = useState(false);
  const [isSavingComponent, setIsSavingComponent] = useState(false);
  const [savedJsxComponentId, setSavedJsxComponentId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const componentName = (generatedDocument?.name || "GeneratedPage")
    .replace(/[^a-zA-Z0-9]/g, "") || "GeneratedPage";
  const safeComponentName = /^[a-zA-Z]/.test(componentName)
    ? componentName
    : `Generated${componentName}`;
  const jsxContent = generatedDocument
    ? generateJSX(
      generatedDocument.rows,
      safeComponentName,
      generatedDocument.globalFont || "'Inter', sans-serif",
    )
    : "";

  const handleGenerate = async (event) => {
    event.preventDefault();
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isGenerating) return;

    if (location.state?.builderImportError) {
      navigate("/generate-ai", { replace: true, state: null });
    }
    setSubmittedPrompt(trimmedPrompt);
    setPrompt("");
    setGeneratedDocument(null);
    setError("");
    setCopied(false);
    setSavedJsxComponentId(null);
    setPreviewOpen(false);
    setSaveMessage("");
    setSaveError("");
    setIsGenerating(true);

    try {
      const document = await generateBuilderFromPrompt(trimmedPrompt);
      setGeneratedDocument(document);
    } catch (generationError) {
      setError(generationError.message || "Gemini could not generate this page. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const openInBuilder = () => {
    if (!generatedDocument) return;
    navigate("/custom-builder", {
      state: {
        generatedBuilderDocument: generatedDocument,
        aiCreationPrompt: submittedPrompt,
      },
    });
  };

  const handleCopyJsx = async () => {
    try {
      await navigator.clipboard.writeText(jsxContent);
      setCopied(true);
      setSaveError("");
      setTimeout(() => setCopied(false), 2000);
    } catch (copyError) {
      setSaveError(copyError.message || "Could not copy the JSX.");
    }
  };

  const handleDownloadJsx = () => {
    const fileName = (generatedDocument?.name || "GeneratedPage")
      .replace(/[^a-zA-Z0-9_-]/g, "") || "GeneratedPage";
    const blob = new Blob([jsxContent], { type: "text/javascript;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.jsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveAsJsx = async () => {
    if (!generatedDocument || isSavingJsx) return;

    setIsSavingJsx(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const baseName = safeComponentName;
      const componentName = `${baseName}JSX`;
      const row = makeRow(1);
      const generatedElement = makeElement("generated-jsx");
      generatedElement.componentName = baseName;
      generatedElement.jsx = jsxContent;
      row.cols[0].elements.push(generatedElement);

      const response = await authenticatedFetch(
        savedJsxComponentId
          ? `/api/components/${savedJsxComponentId}`
          : "/api/components",
        {
          method: savedJsxComponentId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: componentName,
            contentJson: {
              type: "generated-jsx",
              jsx: jsxContent,
              baseName,
              rows: [row],
              globalFont: generatedDocument.globalFont || "'Inter', sans-serif",
              customFonts: Array.isArray(generatedDocument.customFonts)
                ? generatedDocument.customFonts
                : [],
              device: generatedDocument.device || "desktop",
            },
          }),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error?.message || "Failed to save the JSX component.");
      }
      if (!result.data?.id) {
        throw new Error("The API saved the component but did not return its ID.");
      }
      setSavedJsxComponentId(result.data.id);
      setSaveMessage("Generated JSX saved to your component library.");
      window.dispatchEvent(new Event("components:saved"));
    } catch (saveJsxError) {
      setSaveError(saveJsxError.message || "Failed to save the JSX component.");
    } finally {
      setIsSavingJsx(false);
    }
  };

  const handleSaveAsComponent = async () => {
    if (!generatedDocument || isSavingComponent) return;

    setIsSavingComponent(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const response = await authenticatedFetch("/api/components", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: generatedDocument.name.trim(),
          contentJson: {
            rows: generatedDocument.rows,
            globalFont: generatedDocument.globalFont || "'Inter', sans-serif",
            customFonts: Array.isArray(generatedDocument.customFonts)
              ? generatedDocument.customFonts
              : [],
            device: generatedDocument.device || "desktop",
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error?.message || "Failed to save the component.");
      }
      if (!result.data?.id) {
        throw new Error("The API saved the component but did not return its ID.");
      }
      setSaveMessage("Component saved to your library.");
      window.dispatchEvent(new Event("components:saved"));
    } catch (saveComponentError) {
      setSaveError(saveComponentError.message || "Failed to save the component.");
    } finally {
      setIsSavingComponent(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:px-6">
      <div className="mx-auto flex max-w-4xl flex-col">
        <header className="mb-10 flex items-center justify-between">
          <BrandLogo />
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-white hover:text-slate-900"
          >
            <ArrowLeft size={16} />
            Home
          </button>
        </header>

        <section className="mx-auto w-full max-w-3xl">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <Sparkles size={24} />
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Generate with AI</h1>
            <p className="mx-auto mt-3 max-w-xl text-slate-600">
              Describe the page you want. Gemini will build it with editable Component Builder elements.
            </p>
          </div>

          <div
            aria-live="polite"
            className="mb-5 min-h-44 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7"
          >
            {!submittedPrompt && (
              <div className="flex items-start gap-3 text-slate-600">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
                  <Sparkles size={16} />
                </span>
                <p className="pt-1">
                  Tell Gemini what you want to create. For example: “Create a warm, modern landing page for a neighborhood coffee house with a menu, featured drinks, and opening hours.”
                </p>
              </div>
            )}

            {submittedPrompt && (
              <div className="ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-blue-600 px-4 py-3 text-white">
                {submittedPrompt}
              </div>
            )}

            {isGenerating && (
              <div className="flex items-center gap-3 text-slate-600">
                <LoaderCircle size={18} className="animate-spin text-blue-600" />
                <span>Gemini is creating your editable page…</span>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}
            {location.state?.builderImportError && (
              <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {location.state.builderImportError}
              </p>
            )}

            {generatedDocument && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="font-semibold text-emerald-900">{generatedDocument.name} is ready</p>
                <p className="mt-1 text-sm text-emerald-800">
                  Preview, export the JSX, or save this design to your component library.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-violet-800"
                  >
                    <Eye size={16} /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyJsx}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                    {copied ? "Copied" : "Copy JSX"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJsx}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-800"
                  >
                    <Download size={16} /> Download JSX
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAsJsx}
                    disabled={isSavingJsx}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Save size={16} /> {isSavingJsx ? "Saving component…" : savedJsxComponentId ? "Update JSX component" : "Save as JSX"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAsComponent}
                    disabled={isSavingComponent}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"
                  >
                    <Save size={16} /> {isSavingComponent ? "Saving component…" : "Save as Component"}
                  </button>
                  <button
                    type="button"
                    onClick={openInBuilder}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Edit in Component Builder <ArrowRight size={16} />
                  </button>
                </div>
                {(saveMessage || saveError) && (
                  <p
                    role={saveError ? "alert" : "status"}
                    className={`mt-3 text-sm ${saveError ? "text-red-700" : "text-emerald-800"}`}
                  >
                    {saveError || saveMessage}
                  </p>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleGenerate} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <label htmlFor="page-prompt" className="sr-only">Describe the page to generate</label>
            <textarea
              id="page-prompt"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              maxLength={MAX_PROMPT_LENGTH}
              rows={4}
              placeholder="Describe your landing page, style, sections, and content…"
              className="w-full resize-y border-0 bg-transparent px-3 py-2 text-base outline-none placeholder:text-slate-400 focus:ring-0"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-2 pt-3">
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>Generated with Gemini</span>
                <span>{prompt.length}/{MAX_PROMPT_LENGTH}</span>
              </div>
              <button
                type="submit"
                disabled={!prompt.trim() || isGenerating}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isGenerating ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {isGenerating ? "Generating…" : "Generate page"}
              </button>
            </div>
          </form>

          <p className="mt-4 text-center text-sm text-slate-500">
            Have a design screenshot instead?{" "}
            <button
              type="button"
              onClick={() => navigate("/upload")}
              className="font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900"
            >
              Build using design
            </button>
          </p>
        </section>
      </div>
      {generatedDocument && (
        <PreviewModal
          open={previewOpen}
          onClose={() => setPreviewOpen(false)}
          rowsOverride={generatedDocument.rows}
          nameOverride={generatedDocument.name}
          globalFontOverride={generatedDocument.globalFont}
        />
      )}
    </main>
  );
}
