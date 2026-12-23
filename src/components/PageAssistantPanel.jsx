import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Accessibility,
  ArrowRight,
  Check,
  LayoutGrid,
  LoaderCircle,
  MessageSquareText,
  Palette,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { sendBuilderPagePrompt } from '../utils/aiService';
import { validateAiPatches } from '../utils/aiValidation';
import { useAiConfig } from '../context/AiConfigContext';
import AiStatusBanner, { AiStatusBadge } from './AiStatusBanner';
import useBuilderStore from '../store/builderStore';
import './PageAssistantPanel.scss';

const createMessageId = (role) => `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export default function PageAssistantPanel({ open, onClose, onReviewPage, onChangesApplied, page }) {
  const { getFeatureStatus } = useAiConfig();
  const assistantStatus = getFeatureStatus('pageAssistant');
  const isAiAvailable = assistantStatus.status === 'enabled' || assistantStatus.status === 'loading';
  const [messages, setMessages] = useState(() => [{
    id: 'welcome',
    role: 'assistant',
    content: page.sourcePrompt
      ? `I created this page from your request: "${page.sourcePrompt}". Tell me what you would like to refine.`
      : `I can help refine "${page.pageName || 'this page'}". Describe the change you want, and I will preview safe edits before applying them.`,
    findings: [],
  }]);
  const [prompt, setPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [selectedChanges, setSelectedChanges] = useState(new Set());
  const [appliedChanges, setAppliedChanges] = useState(new Set());
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applyMessage, setApplyMessage] = useState('');
  const messagesEndRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [isClosing, setIsClosing] = useState(false);

  const beginClose = useCallback((afterClose = onClose) => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(afterClose, 220);
  }, [isClosing, onClose]);

  const changeOptions = messages.flatMap((message) =>
    (message.findings || [])
      .flatMap((finding, index) => finding.change ? [{
        id: `${message.id}:${index}`,
        finding,
        change: finding.change,
        prompt: message.sourcePrompt,
      }] : [])
  );
  const selectedPatches = changeOptions
    .filter((option) => selectedChanges.has(option.id) && !appliedChanges.has(option.id));

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  }, []);

  useEffect(() => {
    if (!open || isClosing) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || isSending || isClosing) return;
      if (showConfirmation) {
        setShowConfirmation(false);
        setApplyError('');
        return;
      }
      beginClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSending, isClosing, showConfirmation, onClose, beginClose]);

  if (!open) return null;

  const submitPrompt = async (value) => {
    const trimmedPrompt = value.trim();
    if (!trimmedPrompt || isSending) return;

    const conversation = messages
      .filter((message) => message.id !== 'welcome')
      .slice(-8)
      .map(({ role, content }) => ({ role, content }));
    const userMessage = {
      id: createMessageId('user'),
      role: 'user',
      content: trimmedPrompt,
      findings: [],
    };
    setMessages((current) => [...current, userMessage]);
    setPrompt('');
    setError('');
    setIsSending(true);

    try {
      const response = await sendBuilderPagePrompt(
        page,
        trimmedPrompt,
        page.sourcePrompt,
        conversation,
      );
      setMessages((current) => [...current, {
        id: createMessageId('assistant'),
        role: 'assistant',
        content: response.message,
        sourcePrompt: trimmedPrompt,
        findings: response.findings,
      }]);
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message.id !== userMessage.id));
      setError(requestError.message || 'Could not send your request. Please try again.');
      setPrompt(trimmedPrompt);
    } finally {
      setIsSending(false);
    }
  };

  const toggleChange = (id) => {
    setSelectedChanges((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setApplyError('');
  };

  const applyApprovedChanges = () => {
    try {
      const patches = selectedPatches.map(({ change }) => change);
      const patchValidation = validateAiPatches(patches);
      if (!patchValidation.valid) {
        setApplyError(`Validation failed before applying edits: ${patchValidation.errors.join(' ')}`);
        return;
      }
      const count = useBuilderStore.getState().applyElementPatches(patches);
      const appliedPrompts = [...new Set(selectedPatches.map(({ prompt }) => prompt).filter(Boolean))];
      if (count > 0) onChangesApplied?.(appliedPrompts.join('\n\n').slice(0, 4000));
      setAppliedChanges((current) => new Set([...current, ...selectedPatches.map(({ id }) => id)]));
      setSelectedChanges(new Set());
      setShowConfirmation(false);
      setApplyError('');
      setApplyMessage(`${count} approved change${count === 1 ? '' : 's'} applied. Use Undo to reverse them, or Save to keep them.`);
    } catch (applyFailure) {
      setApplyError(applyFailure.message || 'These changes could not be applied. Ask AI to review the latest page state.');
    }
  };

  return (
    <div
      className={`ai-assistant-backdrop pointer-events-none fixed bottom-3 right-3 z-[70] sm:bottom-6 sm:right-6 ${
        isClosing ? 'ai-assistant-closing pointer-events-none' : ''
      }`}
    >
      <section
        role="dialog"
        aria-labelledby="page-assistant-title"
        className="ai-assistant-panel ai-assistant-shell pointer-events-auto relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/20"
      >
        <header className="flex shrink-0 items-start justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <MessageSquareText size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="page-assistant-title" className="font-semibold text-slate-900">AI page assistant</h2>
                <AiStatusBadge status={assistantStatus.status} compact />
              </div>
              <p className="mt-1 text-sm text-slate-500">{page.pageName || 'Current page'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => beginClose()}
              disabled={isSending || isClosing}
              aria-label="Close AI assistant"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {!isAiAvailable && (
            <AiStatusBanner
              status={assistantStatus.status}
              message={`${assistantStatus.reason} Your page is safe — edit properties directly in the right-hand Properties panel.`}
              alternativeLabel="Close & Edit Manually"
              onAlternativeClick={() => beginClose()}
            />
          )}
          {messages.map((message) => (
            <article key={message.id} className={message.role === 'user' ? 'ml-8' : 'mr-5'}>
              <div className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
                message.role === 'user'
                  ? 'rounded-br-sm bg-violet-700 text-white'
                  : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'
              }`}>
                {message.role === 'assistant' && (
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                    <Sparkles size={13} />
                    AI assistant
                  </p>
                )}
                <p className="whitespace-pre-wrap break-words">{message.content}</p>
              </div>

              {message.findings?.map((finding, index) => {
                const changeId = `${message.id}:${index}`;
                return (
                  <div key={changeId} className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
                    <p className="font-semibold text-slate-900">{finding.title}</p>
                    <p className="mt-1 text-sm leading-5 text-slate-600">{finding.recommendation}</p>
                    {finding.change && (
                      <div className="mt-3 rounded-lg border border-violet-100 p-3">
                        <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-800">
                          <input
                            type="checkbox"
                            checked={selectedChanges.has(changeId)}
                            disabled={appliedChanges.has(changeId)}
                            onChange={() => toggleChange(changeId)}
                            className="mt-0.5 accent-violet-700"
                          />
                          <span>
                            Apply to {finding.change.elementType}: <strong>{finding.change.elementLabel}</strong>
                          </span>
                          {appliedChanges.has(changeId) && (
                            <span className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <Check size={13} />
                              Applied
                            </span>
                          )}
                        </label>
                        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-xs">
                          <div className="min-w-0 rounded-md bg-rose-50 p-2">
                            <p className="font-semibold uppercase tracking-wide text-rose-700">Current</p>
                            <p className="mt-1 break-words text-slate-700">{finding.change.before}</p>
                          </div>
                          <span aria-hidden="true" className="pt-6 text-slate-400">→</span>
                          <div className="min-w-0 rounded-md bg-emerald-50 p-2">
                            <p className="font-semibold uppercase tracking-wide text-emerald-700">Suggested</p>
                            <p className="mt-1 break-words text-slate-700">{finding.change.after}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </article>
          ))}

          {isSending && (
            <div role="status" className="flex items-center gap-2 text-sm text-slate-500">
              <LoaderCircle size={16} className="animate-spin text-violet-700" />
              Thinking about this page…
            </div>
          )}
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            </div>
          )}
          {applyMessage && (
            <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              {applyMessage}
            </p>
          )}
          {applyError && !showConfirmation && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
              {applyError}
            </p>
          )}
          <div ref={messagesEndRef} />
        </div>

        {selectedPatches.length > 0 && (
          <footer className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
            <p className="text-sm text-slate-600">
              {selectedPatches.length} edit{selectedPatches.length === 1 ? '' : 's'} selected
            </p>
            <button
              type="button"
              onClick={() => setShowConfirmation(true)}
              className="rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
            >
              Review and apply
            </button>
          </footer>
        )}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitPrompt(prompt);
          }}
          className="shrink-0 border-t border-slate-200 bg-white p-3"
        >
          <label htmlFor="ai-page-prompt" className="sr-only">Ask AI to refine this page</label>
          <button
            type="button"
            onClick={() => beginClose(onReviewPage)}
            disabled={isSending || isClosing}
            aria-label="Run AI agent review for design, consistency, layout, and accessibility"
            className="group mb-2 flex w-full items-center gap-2.5 rounded-xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 p-2.5 text-left text-white shadow-md shadow-indigo-300/40 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-300/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="text-xs font-semibold">Review this page</span>
                <span className="rounded-full border border-white/25 bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/90">
                  AI agent
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-white/80">
                Design, consistency & UX · suggestions only
              </span>
            </span>
            <span aria-hidden="true" className="flex shrink-0 items-center gap-0.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white sm:h-7 sm:w-7"><Palette size={12} /></span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white sm:h-7 sm:w-7"><LayoutGrid size={12} /></span>
              <span className="flex h-6 w-6 items-center justify-center rounded-md border border-white/20 bg-white/10 text-white sm:h-7 sm:w-7"><Accessibility size={12} /></span>
            </span>
            <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-white/90 transition-transform group-hover:translate-x-0.5" />
          </button>
          <textarea
            id="ai-page-prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submitPrompt(prompt);
              }
            }}
            maxLength={2000}
            rows={2}
            placeholder="Ask for a change…"
            className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-[11px] leading-4 text-slate-500">
              Page content and prompts are sent to Gemini. Nothing changes until you confirm.
            </p>
            <button
              type="submit"
              disabled={!prompt.trim() || isSending || !isAiAvailable}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-violet-700 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {isSending ? <LoaderCircle size={15} className="animate-spin" /> : <Send size={15} />}
              {!isAiAvailable ? 'Unavailable' : 'Send'}
            </button>
          </div>
        </form>

        {showConfirmation && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/50 p-5">
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="assistant-apply-title"
              className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
            >
              <h3 id="assistant-apply-title" className="text-lg font-semibold text-slate-900">
                Apply selected edits?
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Review the exact changes. They will be applied to the canvas as one undoable action.
              </p>
              <div className="mt-4 max-h-56 space-y-2 overflow-y-auto">
                {selectedPatches.map(({ id, change }) => (
                  <div key={id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <p className="font-medium text-slate-800">
                      {change.elementType}: {change.elementLabel} <span className="text-slate-500">({change.field})</span>
                    </p>
                    <p className="mt-1 break-words text-slate-600">
                      <span className="text-rose-700">{change.before}</span>
                      <span className="mx-2 text-slate-400">→</span>
                      <span className="text-emerald-700">{change.after}</span>
                    </p>
                  </div>
                ))}
              </div>
              {applyError && (
                <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {applyError}
                </p>
              )}
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowConfirmation(false);
                    setApplyError('');
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applyApprovedChanges}
                  className="rounded-lg bg-violet-700 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-800"
                >
                  Confirm and apply
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
