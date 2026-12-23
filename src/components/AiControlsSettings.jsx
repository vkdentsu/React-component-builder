import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  Gauge,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { authenticatedFetch } from '../utils/api';
import { notifyAiConfigUpdated } from '../context/AiConfigContext';
import { AiStatusBadge } from './AiStatusBanner';

const FEATURE_ORDER = [
  'pageGeneration',
  'designToCode',
  'themeGeneration',
  'pageAssistant',
  'pageReview',
];

function ProgressBar({ percent, label, valueText }) {
  const safePercent = Math.min(100, Math.max(0, Number(percent) || 0));
  const color = safePercent >= 100
    ? 'bg-rose-500'
    : safePercent >= 80
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono text-slate-700">{valueText}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full rounded-full transition-all duration-300 ${color}`}
          style={{ width: `${safePercent}%` }}
        />
      </div>
    </div>
  );
}

export default function AiControlsSettings() {
  const [configState, setConfigState] = useState(null);
  const [usageDetails, setUsageDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Editable form state
  const [enabled, setEnabled] = useState(true);
  const [model, setModel] = useState('gemini-3.6-flash');
  const [features, setFeatures] = useState({});
  const [dailyRequestLimit, setDailyRequestLimit] = useState(0);
  const [monthlyTokenLimit, setMonthlyTokenLimit] = useState(0);
  const [monthlyBudgetUsd, setMonthlyBudgetUsd] = useState(0);
  const [inputCostPer1MTokens, setInputCostPer1MTokens] = useState(0.15);
  const [outputCostPer1MTokens, setOutputCostPer1MTokens] = useState(0.6);

  const hydrateForm = useCallback((snapshot) => {
    setConfigState(snapshot);
    setEnabled(Boolean(snapshot.enabled));
    setModel(snapshot.model || 'gemini-3.6-flash');
    const nextFeatures = {};
    for (const key of FEATURE_ORDER) {
      nextFeatures[key] = Boolean(snapshot.features?.[key]?.enabled ?? true);
    }
    setFeatures(nextFeatures);
    setDailyRequestLimit(snapshot.limits?.dailyRequestLimit ?? 0);
    setMonthlyTokenLimit(snapshot.limits?.monthlyTokenLimit ?? 0);
    setMonthlyBudgetUsd(snapshot.limits?.monthlyBudgetUsd ?? 0);
    setInputCostPer1MTokens(snapshot.pricing?.inputCostPer1MTokens ?? 0.15);
    setOutputCostPer1MTokens(snapshot.pricing?.outputCostPer1MTokens ?? 0.6);
  }, []);

  const loadAiData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cfgRes, usageRes] = await Promise.all([
        authenticatedFetch('/api/ai/config'),
        authenticatedFetch('/api/ai/usage'),
      ]);
      const cfgJson = await cfgRes.json();
      const usageJson = await usageRes.json();
      if (!cfgRes.ok) {
        throw new Error(cfgJson?.error?.message || 'Could not load AI configuration.');
      }
      hydrateForm(cfgJson.data);
      if (usageRes.ok && usageJson?.data) {
        setUsageDetails(usageJson.data);
      }
    } catch (err) {
      setError(err?.message || 'Could not load AI controls.');
    } finally {
      setLoading(false);
    }
  }, [hydrateForm]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      authenticatedFetch('/api/ai/config').then(async (res) => ({ ok: res.ok, json: await res.json() })),
      authenticatedFetch('/api/ai/usage').then(async (res) => ({ ok: res.ok, json: await res.json() })),
    ])
      .then(([cfg, usageRes]) => {
        if (cancelled) return;
        if (!cfg.ok) {
          setError(cfg.json?.error?.message || 'Could not load AI configuration.');
          return;
        }
        hydrateForm(cfg.json.data);
        if (usageRes.ok && usageRes.json?.data) {
          setUsageDetails(usageRes.json.data);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || 'Could not load AI controls.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrateForm]);

  const handleSave = async (event) => {
    event?.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await authenticatedFetch('/api/ai/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          model: model.trim() || 'gemini-3.6-flash',
          features,
          limits: {
            dailyRequestLimit: Math.max(0, Number(dailyRequestLimit) || 0),
            monthlyTokenLimit: Math.max(0, Number(monthlyTokenLimit) || 0),
            monthlyBudgetUsd: Math.max(0, Number(monthlyBudgetUsd) || 0),
          },
          pricing: {
            inputCostPer1MTokens: Math.max(0, Number(inputCostPer1MTokens) || 0),
            outputCostPer1MTokens: Math.max(0, Number(outputCostPer1MTokens) || 0),
          },
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error?.message || 'Failed to save AI configuration.');
      }
      hydrateForm(json.data);
      setMessage('AI configuration saved. Changes apply immediately with no code change or restart.');
      notifyAiConfigUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to save AI configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetUsage = async () => {
    if (!window.confirm('Reset all tracked AI usage counters and cost totals?')) {
      return;
    }
    setResetting(true);
    setError('');
    setMessage('');
    try {
      const response = await authenticatedFetch('/api/ai/usage/reset', {
        method: 'POST',
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json?.error?.message || 'Could not reset AI usage.');
      }
      hydrateForm(json.data);
      setUsageDetails((prev) => ({
        ...prev,
        ...json.data.usage,
        recentEvents: [],
        byFeature: Object.fromEntries(
          FEATURE_ORDER.map((k) => [
            k,
            { requests: 0, failedRequests: 0, blockedRequests: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0, estimatedCostUsd: 0 },
          ]),
        ),
      }));
      setMessage('AI usage counters have been reset.');
      notifyAiConfigUpdated();
    } catch (err) {
      setError(err?.message || 'Could not reset AI usage.');
    } finally {
      setResetting(false);
    }
  };

  const usage = configState?.usage || {};
  const today = usage.today || { requests: 0, failedRequests: 0, blockedRequests: 0, totalTokens: 0, estimatedCostUsd: 0 };
  const month = usage.month || { requests: 0, failedRequests: 0, blockedRequests: 0, totalTokens: 0, estimatedCostUsd: 0 };
  const percentages = usage.percentages || {};

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Sparkles size={16} className="text-violet-600" />
            <span>AI Guardrails, Feature Controls & Cost Limits</span>
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Enable or disable AI globally or per feature, configure budgets and rate limits, and track usage without changing code.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {configState && <AiStatusBadge status={configState.overallStatus} />}
          <button
            type="button"
            onClick={loadAiData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Live Usage Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200/70 bg-slate-50 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Activity size={13} className="text-blue-600" /> Requests Today
          </p>
          <p className="mt-1 text-lg font-bold text-slate-800">
            {today.requests}
            {Number(dailyRequestLimit) > 0 && (
              <span className="text-xs font-normal text-slate-500"> / {dailyRequestLimit}</span>
            )}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {today.failedRequests} failed · {today.blockedRequests} blocked
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/70 bg-slate-50 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Gauge size={13} className="text-indigo-600" /> Monthly Tokens
          </p>
          <p className="mt-1 text-lg font-bold text-slate-800">
            {(month.totalTokens || 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {Number(monthlyTokenLimit) > 0
              ? `Limit: ${Number(monthlyTokenLimit).toLocaleString()}`
              : 'No token limit set'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/70 bg-slate-50 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <DollarSign size={13} className="text-emerald-600" /> Monthly Est. Cost
          </p>
          <p className="mt-1 text-lg font-bold text-slate-800">
            ${(month.estimatedCostUsd || 0).toFixed(4)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-500">
            {Number(monthlyBudgetUsd) > 0
              ? `Budget: $${Number(monthlyBudgetUsd).toFixed(2)}`
              : 'No budget cap set'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200/70 bg-slate-50 p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <ShieldCheck size={13} className="text-violet-600" /> Provider Key
          </p>
          <p className="mt-1 text-sm font-bold text-slate-800">
            {configState?.providerConfigured ? 'Configured' : 'Missing'}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-slate-500">
            Model: {configState?.model || model}
          </p>
        </div>
      </div>

      {/* Budget Progress Bars (only shown when limits configured) */}
      {(Number(dailyRequestLimit) > 0 || Number(monthlyTokenLimit) > 0 || Number(monthlyBudgetUsd) > 0) && (
        <div className="space-y-3 rounded-xl border border-slate-200/70 bg-slate-50/70 p-4">
          <h3 className="text-xs font-semibold text-slate-700">Active Budget & Limit Utilization</h3>
          {Number(dailyRequestLimit) > 0 && (
            <ProgressBar
              label="Daily Requests"
              percent={percentages.dailyRequestLimit}
              valueText={`${today.requests} / ${dailyRequestLimit}`}
            />
          )}
          {Number(monthlyTokenLimit) > 0 && (
            <ProgressBar
              label="Monthly Tokens"
              percent={percentages.monthlyTokenLimit}
              valueText={`${(month.totalTokens || 0).toLocaleString()} / ${Number(monthlyTokenLimit).toLocaleString()}`}
            />
          )}
          {Number(monthlyBudgetUsd) > 0 && (
            <ProgressBar
              label="Monthly Budget (USD)"
              percent={percentages.monthlyBudgetUsd}
              valueText={`$${(month.estimatedCostUsd || 0).toFixed(4)} / $${Number(monthlyBudgetUsd).toFixed(2)}`}
            />
          )}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Master Switch */}
        <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div>
            <p className="text-sm font-semibold text-slate-800">Enable AI Features (Master Switch)</p>
            <p className="mt-0.5 text-xs text-slate-500">
              Turn off to disable all AI endpoints immediately and guide users to templates and manual editing.
            </p>
          </div>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="peer sr-only"
              aria-label="Enable AI Features globally"
            />
            <div className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-violet-600 peer-focus:ring-2 peer-focus:ring-violet-300 after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5" />
          </label>
        </div>

        {/* Individual Feature Toggles */}
        <div>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Individual AI Features
          </h3>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {FEATURE_ORDER.map((key) => {
              const info = configState?.features?.[key];
              const isOn = Boolean(features[key]);
              const featureUsage = usageDetails?.byFeature?.[key] || info?.usage;
              return (
                <div key={key} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-800">
                        {info?.label || key}
                      </span>
                      {info && <AiStatusBadge status={info.status} compact />}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{info?.description}</p>
                    {featureUsage && (
                      <p className="mt-1 text-[10px] font-mono text-slate-400">
                        {featureUsage.requests || 0} req · {(featureUsage.totalTokens || 0).toLocaleString()} tokens · ${(featureUsage.estimatedCostUsd || 0).toFixed(4)}
                      </p>
                    )}
                  </div>
                  <label className="relative inline-flex cursor-pointer items-center">
                    <input
                      type="checkbox"
                      checked={isOn}
                      onChange={(e) => setFeatures((prev) => ({ ...prev, [key]: e.target.checked }))}
                      className="peer sr-only"
                      aria-label={`Toggle ${info?.label || key}`}
                    />
                    <div className="h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 peer-focus:ring-2 peer-focus:ring-blue-300 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-4" />
                  </label>
                </div>
              );
            })}
          </div>
        </div>

        {/* Limits & Pricing */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="ai-daily-limit" className="block text-xs font-medium text-slate-700">
              Daily Request Limit (0 = unlimited)
            </label>
            <input
              id="ai-daily-limit"
              type="number"
              min="0"
              step="1"
              value={dailyRequestLimit}
              onChange={(e) => setDailyRequestLimit(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ai-token-limit" className="block text-xs font-medium text-slate-700">
              Monthly Token Limit (0 = unlimited)
            </label>
            <input
              id="ai-token-limit"
              type="number"
              min="0"
              step="1000"
              value={monthlyTokenLimit}
              onChange={(e) => setMonthlyTokenLimit(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ai-budget-usd" className="block text-xs font-medium text-slate-700">
              Monthly Budget USD (0 = unlimited)
            </label>
            <input
              id="ai-budget-usd"
              type="number"
              min="0"
              step="0.01"
              value={monthlyBudgetUsd}
              onChange={(e) => setMonthlyBudgetUsd(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="ai-model" className="block text-xs font-medium text-slate-700">
              Gemini Model
            </label>
            <input
              id="ai-model"
              type="text"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="gemini-3.6-flash"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ai-input-cost" className="block text-xs font-medium text-slate-700">
              Input Cost ($ / 1M tokens)
            </label>
            <input
              id="ai-input-cost"
              type="number"
              min="0"
              step="0.01"
              value={inputCostPer1MTokens}
              onChange={(e) => setInputCostPer1MTokens(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="ai-output-cost" className="block text-xs font-medium text-slate-700">
              Output Cost ($ / 1M tokens)
            </label>
            <input
              id="ai-output-cost"
              type="number"
              min="0"
              step="0.01"
              value={outputCostPer1MTokens}
              onChange={(e) => setOutputCostPer1MTokens(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={handleResetUsage}
            disabled={resetting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw size={13} />
            {resetting ? 'Resetting…' : 'Reset Usage Counters'}
          </button>
          <button
            type="submit"
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
          >
            <Save size={14} />
            {saving ? 'Saving…' : 'Save AI Configuration'}
          </button>
        </div>
      </form>
    </section>
  );
}
