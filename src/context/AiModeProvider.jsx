import { useCallback, useEffect, useMemo, useState } from "react";
import { authenticatedFetch } from "../utils/api";
import { getAuthUser, hasUnexpiredAuthToken, saveAuthUser } from "../utils/auth";
import AiModeContext from "./aiModeContext";

export function AiModeProvider({ children }) {
  const [aiEnabled, setAiEnabled] = useState(() => getAuthUser()?.aiEnabled !== false);
  const [loading, setLoading] = useState(() => hasUnexpiredAuthToken());
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");

  const loadPreference = useCallback(async () => {
    if (!hasUnexpiredAuthToken()) {
      setAiEnabled(true);
      setLoading(false);
      setLoadError("");
      return;
    }

    setLoading(true);
    try {
      const response = await authenticatedFetch("/api/auth/me");
      const result = await response.json();
      if (!response.ok || !result?.data?.user) {
        throw new Error(result?.error?.message || "Could not load AI mode settings.");
      }

      setAiEnabled(result.data.user.aiEnabled !== false);
      saveAuthUser(result.data.user);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message || "Could not load AI mode settings.");
      setAiEnabled(getAuthUser()?.aiEnabled !== false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(loadPreference, 0);
    window.addEventListener("auth:session-changed", loadPreference);
    window.addEventListener("auth:unauthorized", loadPreference);
    return () => {
      window.clearTimeout(initialLoad);
      window.removeEventListener("auth:session-changed", loadPreference);
      window.removeEventListener("auth:unauthorized", loadPreference);
    };
  }, [loadPreference]);

  const updateAiEnabled = useCallback(async (enabled) => {
    setSaving(true);
    try {
      const response = await authenticatedFetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aiEnabled: enabled }),
      });
      const result = await response.json();
      if (!response.ok || !result?.data?.user) {
        throw new Error(result?.error?.message || "Could not save AI mode settings.");
      }

      setAiEnabled(result.data.user.aiEnabled !== false);
      saveAuthUser(result.data.user);
      setLoadError("");
      return result.data.user.aiEnabled !== false;
    } finally {
      setSaving(false);
    }
  }, []);

  const value = useMemo(() => ({
    aiEnabled,
    loading,
    saving,
    loadError,
    updateAiEnabled,
  }), [aiEnabled, loading, saving, loadError, updateAiEnabled]);

  return <AiModeContext.Provider value={value}>{children}</AiModeContext.Provider>;
}
