import { useState } from "react";
import { ArrowLeft, ArrowRight, LoaderCircle, Sparkles } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import { generateBuilderFromPrompt } from "../utils/aiService";

const MAX_PROMPT_LENGTH = 4000;

export default function GenerateWithAI() {
  const location = useLocation();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [submittedPrompt, setSubmittedPrompt] = useState("");
  const [generatedDocument, setGeneratedDocument] = useState(null);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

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
                <p className="font-semibold text-emerald-900">
                  {generatedDocument.name} is ready
                </p>
                <p className="mt-1 text-sm text-emerald-800">
                  Open it in the Component Builder to edit the generated sections, text, and layout.
                </p>
                <button
                  type="button"
                  onClick={openInBuilder}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Edit in Component Builder
                  <ArrowRight size={16} />
                </button>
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
    </main>
  );
}
