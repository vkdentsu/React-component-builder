import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getApiUrl } from '../utils/api';

const AiConfigContext = createContext({
  aiStatus: null,
  loading: false,
  error: '',
  refreshAiStatus: async () => null,
  getFeatureStatus: () => ({
    status: 'unknown',
    available: true,
    enabled: true,
    reason: '',
    nonAiAlternative: 'Use the manual builder or built-in templates.',
  }),
});

const UNAVAILABLE_FALLBACK = {
  overallStatus: 'unavailable',
  overallReason: 'Could not reach the backend AI status service. You can continue using manual editing and templates.',
  enabled: false,
  providerConfigured: false,
  model: '',
  limitReached: false,
  limits: { dailyRequestLimit: 0, monthlyTokenLimit: 0, monthlyBudgetUsd: 0 },
  pricing: { inputCostPer1MTokens: 0.15, outputCostPer1MTokens: 0.6 },
  features: {},
  usage: {
    today: { requests: 0, failedRequests: 0, blockedRequests: 0, totalTokens: 0, estimatedCostUsd: 0 },
    month: { requests: 0, failedRequests: 0, blockedRequests: 0, totalTokens: 0, estimatedCostUsd: 0 },
    lifetime: { requests: 0, failedRequests: 0, blockedRequests: 0, totalTokens: 0, estimatedCostUsd: 0 },
    percentages: { monthlyBudgetUsd: 0, dailyRequestLimit: 0, monthlyTokenLimit: 0 },
  },
};

export function AiConfigProvider({ children }) {
  const [aiStatus, setAiStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refreshAiStatus = useCallback(async () => {
    try {
      const response = await fetch(getApiUrl('/api/ai/status'), { cache: 'no-store' });
      const json = await response.json();
      if (!response.ok || !json?.data) {
        throw new Error(json?.error?.message || 'AI status endpoint returned an error.');
      }
      setAiStatus(json.data);
      setError('');
      return json.data;
    } catch (err) {
      setAiStatus(UNAVAILABLE_FALLBACK);
      setError(err?.message || 'AI service status is currently unavailable.');
      return UNAVAILABLE_FALLBACK;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = () => {
      fetch(getApiUrl('/api/ai/status'), { cache: 'no-store' })
        .then(async (response) => {
          const json = await response.json();
          if (cancelled) return;
          if (!response.ok || !json?.data) {
            throw new Error(json?.error?.message || 'AI status endpoint returned an error.');
          }
          setAiStatus(json.data);
          setError('');
        })
        .catch((err) => {
          if (cancelled) return;
          setAiStatus(UNAVAILABLE_FALLBACK);
          setError(err?.message || 'AI service status is currently unavailable.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    };

    fetchStatus();
    window.addEventListener('ai:config-updated', fetchStatus);
    return () => {
      cancelled = true;
      window.removeEventListener('ai:config-updated', fetchStatus);
    };
  }, []);

  const getFeatureStatus = useCallback((featureKey) => {
    if (!aiStatus) {
      return {
        status: 'loading',
        available: false,
        enabled: false,
        reason: 'Checking AI availability…',
        nonAiAlternative: 'You can always use manual editing or built-in templates.',
      };
    }
    const feature = aiStatus.features?.[featureKey];
    if (feature) {
      return feature;
    }
    return {
      status: aiStatus.overallStatus || 'unavailable',
      available: aiStatus.overallStatus === 'enabled',
      enabled: Boolean(aiStatus.enabled),
      reason: aiStatus.overallReason || 'AI feature status unavailable.',
      nonAiAlternative: 'You can continue using manual editing or built-in templates.',
    };
  }, [aiStatus]);

  return (
    <AiConfigContext.Provider
      value={{
        aiStatus,
        loading,
        error,
        refreshAiStatus,
        getFeatureStatus,
      }}
    >
      {children}
    </AiConfigContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAiConfig() {
  return useContext(AiConfigContext);
}

// eslint-disable-next-line react-refresh/only-export-components
export function notifyAiConfigUpdated() {
  window.dispatchEvent(new Event('ai:config-updated'));
}
