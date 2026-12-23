import { AlertTriangle, CheckCircle2, CloudOff, Gauge, PowerOff, Settings } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const STATUS_CONFIG = {
  enabled: {
    label: 'AI Enabled',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    bannerClass: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    Icon: CheckCircle2,
  },
  disabled: {
    label: 'AI Disabled',
    badgeClass: 'border-slate-300 bg-slate-100 text-slate-700',
    bannerClass: 'border-slate-300 bg-slate-100 text-slate-800',
    Icon: PowerOff,
  },
  limit_reached: {
    label: 'AI Limit Reached',
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-800',
    bannerClass: 'border-amber-300 bg-amber-50 text-amber-900',
    Icon: Gauge,
  },
  unavailable: {
    label: 'AI Unavailable',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-700',
    bannerClass: 'border-rose-200 bg-rose-50 text-rose-900',
    Icon: CloudOff,
  },
  loading: {
    label: 'Checking AI…',
    badgeClass: 'border-slate-200 bg-slate-50 text-slate-500',
    bannerClass: 'border-slate-200 bg-slate-50 text-slate-700',
    Icon: AlertTriangle,
  },
};

export function AiStatusBadge({ status = 'enabled', label, compact = false }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unavailable;
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
        compact ? 'text-[10px]' : 'text-xs'
      } ${cfg.badgeClass}`}
    >
      <Icon size={compact ? 11 : 13} />
      <span>{label || cfg.label}</span>
    </span>
  );
}

export default function AiStatusBanner({
  status = 'disabled',
  title,
  message,
  alternativeLabel,
  onAlternativeClick,
  showSettingsLink = true,
  className = '',
}) {
  const navigate = useNavigate();
  if (status === 'enabled' || status === 'loading') return null;

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.unavailable;
  const Icon = cfg.Icon;
  const defaultTitle = status === 'disabled'
    ? 'AI feature is turned off'
    : status === 'limit_reached'
      ? 'AI usage or budget limit reached'
      : 'AI service is currently unavailable';

  return (
    <div
      role="status"
      className={`rounded-xl border p-4 text-sm ${cfg.bannerClass} ${className}`}
    >
      <div className="flex items-start gap-3">
        <Icon size={18} className="mt-0.5 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title || defaultTitle}</p>
          {message && <p className="mt-1 text-xs leading-5 opacity-90">{message}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {alternativeLabel && onAlternativeClick && (
              <button
                type="button"
                onClick={onAlternativeClick}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                {alternativeLabel}
              </button>
            )}
            {showSettingsLink && (
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 bg-white/80 px-3 py-1.5 text-xs font-semibold transition hover:bg-white"
              >
                <Settings size={13} />
                AI Settings & Usage
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
