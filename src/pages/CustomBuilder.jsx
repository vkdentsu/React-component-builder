import { useState, useEffect, useCallback, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
  rectIntersection,
} from '@dnd-kit/core';

import { CheckCircle2, AlertCircle, X, FileText, Sparkles } from 'lucide-react';
import useBuilderStore, { makeElement } from '../store/builderStore';
import { DRAG_TYPES } from '../utils/palette';
import {
  parseColDroppableId,
  parseRootDroppableId,
  getRowsAtHops,
} from '../utils/treeHelpers';
import Sidebar from '../components/Sidebar';
import Canvas from '../components/Canvas';
import PropsPanel from '../components/PropsPanel';
import Toolbar from '../components/Toolbar';
import ExportModal from '../components/ExportModal';
import ExportJsonModal from '../components/ExportJsonModal';
import ImportJsonModal from '../components/ImportJsonModal';
import PreviewModal from '../components/PreviewModal';
import ThemeModal from '../components/ThemeModal';
import ElementPreview from '../components/ElementPreview';
import PageReviewPanel from '../components/PageReviewPanel';
import PageAssistantPanel from '../components/PageAssistantPanel';
import { loadGoogleFont } from "../utils/loadGoogleFont";
import { authenticatedFetch } from '../utils/api';
import { ensureUserTheme } from '../utils/ensureUserTheme';
import { generateJSX } from '../utils/codeGen';
import {
  deployProjectToVercel,
  getProjectDeploymentStatus,
  getVercelDeploymentLogs,
} from '../utils/projectDeployment';
import { hasUnexpiredAuthToken } from '../utils/auth';
import { tokensToCssRules, tokensToCssString } from '../utils/themeDefaults';
import useAiMode from '../context/useAiMode';

function isHttpsUrl(value) {
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

function getPublishedPagePath(meta) {
  const segments = [meta?.projectSlug, meta?.slug]
    .filter(Boolean)
    .map((segment) => String(segment).replace(/^\/+|\/+$/g, ''));
  return `/${segments.join('/')}`;
}

function isPublishingResult(value) {
  const deployment = value?.deployment;
  return typeof deployment?.projectId === 'string'
    && isHttpsUrl(deployment.projectUrl)
    && typeof deployment.deploymentId === 'string'
    && (deployment.deploymentUrl === null || isHttpsUrl(deployment.deploymentUrl))
    && typeof deployment.deploymentState === 'string';
}

const ACTIVE_DEPLOYMENT_STATES = new Set([
  'QUEUED',
  'INITIALIZING',
  'BUILDING',
  'ANALYZING',
  'UPLOADING',
  'DEPLOYING',
  'FINALIZING',
]);

async function savePublishingResult(documentId, publishingResult) {
  const response = await authenticatedFetch(
    `/api/integrations/publishing-results/${encodeURIComponent(documentId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(publishingResult),
    },
  );
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error?.message || 'Could not save publishing links.');
  }
  return result.data;
}

export default function CustomBuilder() {
  const location = useLocation();
  const navigate = useNavigate();
  const { aiEnabled } = useAiMode();
  const [searchParams] = useSearchParams();
  const pageIdFromUrl = searchParams.get('pageId');
  const [exportOpen, setExportOpen] = useState(false);
  const [exportJsonOpen, setExportJsonOpen] = useState(false);
  const [importJsonOpen, setImportJsonOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pageReviewOpen, setPageReviewOpen] = useState(false);
  const [pageReviewSession, setPageReviewSession] = useState(0);
  const [aiAssistantOpen, setAiAssistantOpen] = useState(() => Boolean(location.state?.aiCreationPrompt));
  const [manualFallback, setManualFallback] = useState(() => location.state?.manualFallback || null);
  const [aiAssistantSession, setAiAssistantSession] = useState(0);
  const [pageSettingsOpen, setPageSettingsOpen] = useState(false);
  const [activeDrag, setActiveDrag] = useState(null);
  // Saving & Toast states
  const [isSaving, setIsSaving] = useState(false);
  const [isPublishingPage, setIsPublishingPage] = useState(false);
  const [isRepublishingPage, setIsRepublishingPage] = useState(false);
  const [saveComponentOpen, setSaveComponentOpen] = useState(false);
  const [componentName, setComponentName] = useState('');
  const [isSavingComponent, setIsSavingComponent] = useState(false);
  const [toast, setToast] = useState(null);
  const [integrationConnections, setIntegrationConnections] = useState({ vercel: null });
  const [isDeploying, setIsDeploying] = useState(false);
  const [deploymentStatusError, setDeploymentStatusError] = useState('');
  const [deploymentAttemptError, setDeploymentAttemptError] = useState('');
  const [deploymentLogsOpen, setDeploymentLogsOpen] = useState(false);
  const [deploymentLogsLoading, setDeploymentLogsLoading] = useState(false);
  const [deploymentLogsError, setDeploymentLogsError] = useState('');
  const [deploymentLogsCopyError, setDeploymentLogsCopyError] = useState('');
  const [deploymentLogs, setDeploymentLogs] = useState('');
  const [deploymentLogsCopied, setDeploymentLogsCopied] = useState(false);
  const loadedPublishingResultsRef = useRef(new Set());
  const initializedGeneratedLocationRef = useRef(null);
  const initializedManualFallbackRef = useRef(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const handleClose = () => setExportOpen(false);

  const {
    rows,
    addRow,
    insertRows,
    addElement,
    updateElement,
    reorderElements,
    moveElement,
    findElementLocation,
    removeElement,
    removeRow,
    selectedId,
    selectedType,
    undo,
    redo,
    canUndo,
    canRedo,
    globalFont,
    builderMode,
    activeDbPageId,
    documents,
    activeDocId,
    publishingResults,
    setPublishingResults,
    pageMeta,
    setPageMeta,
    setActiveDbPageId,
    loadPageFromDb,
    initNewDbPage,
    openAiBuilderDocument,
    markComponentSaved,
    fetchThemes,
    activeTheme,
    availableThemes,
    selectTheme,
    isThemeModalOpen,
    closeThemeModal,
  } = useBuilderStore();
  const isGuestMode = !hasUnexpiredAuthToken();
  const isComponentMode = !pageIdFromUrl && builderMode === 'component';
  const loadedPageIdRef = useRef(null);
  const activeDocument = documents.find((document) => document.id === activeDocId);
  const canSaveAsComponent = isComponentMode || activeDocument?.source === 'ai';
  const canUseAiAssistant = aiEnabled
    && !isGuestMode
    && !isComponentMode
    && (Boolean(activeDbPageId) || activeDocument?.source === 'ai');
  const openAiAssistant = () => {
    setAiAssistantSession((session) => session + 1);
    setAiAssistantOpen(true);
  };

  useEffect(() => {
    const fallback = location.state?.manualFallback;
    if (!fallback || initializedManualFallbackRef.current === location.key) return;

    initializedManualFallbackRef.current = location.key;
    setManualFallback(fallback);
    const name = typeof fallback.pageName === 'string' && fallback.pageName.trim()
      ? fallback.pageName.trim()
      : 'New Page';
    const builder = useBuilderStore.getState();
    builder.newComponent();
    builder.renameDocument(builder.activeDocId, name);
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: null,
    });
  }, [location, navigate]);

  const savedPublishingResults = publishingResults?.[activeDocId];
  const deployment = savedPublishingResults?.deployment
    && typeof savedPublishingResults.deployment.projectId === 'string'
    && (savedPublishingResults.deployment.deploymentUrl === null
      || isHttpsUrl(savedPublishingResults.deployment.deploymentUrl))
    ? savedPublishingResults.deployment
    : null;
  const deploymentState = String(deployment?.deploymentState || '').toUpperCase();
  const deploymentInProgress = ACTIVE_DEPLOYMENT_STATES.has(deploymentState);
  const deploymentFailed = ['ERROR', 'CANCELED', 'CANCELLED'].includes(deploymentState);
  const deploymentNeedsRefresh = deploymentInProgress
    || (deploymentFailed && deployment?.deploymentLogsChecked !== true);

  useEffect(() => {
    const generatedDocument = location.state?.generatedBuilderDocument;
    if (!generatedDocument || initializedGeneratedLocationRef.current === location.key) return;

    initializedGeneratedLocationRef.current = location.key;
    try {
      openAiBuilderDocument(
        generatedDocument,
        location.state?.aiCreationPrompt || '',
        location.state?.savedComponentId || null,
      );
      navigate(`${location.pathname}${location.search}${location.hash}`, {
        replace: true,
        state: null,
      });
    } catch (error) {
      console.error('Could not open the generated page in the builder:', error);
      navigate('/generate-ai', {
        replace: true,
        state: { builderImportError: error.message || 'Could not open the generated page in the builder.' },
      });
    }
  }, [location, navigate, openAiBuilderDocument]);

  useEffect(() => {
    if (isGuestMode || isComponentMode) return undefined;
    let cancelled = false;
    authenticatedFetch('/api/integrations/connections')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Could not load publishing credentials.');
        if (!cancelled) setIntegrationConnections(result.data || { vercel: null });
      })
      .catch((error) => {
        if (!cancelled) showToast(error.message || 'Could not load publishing credentials.', 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [isComponentMode, isGuestMode, showToast]);

  useEffect(() => {
    if (isGuestMode || !activeDocId || loadedPublishingResultsRef.current.has(activeDocId)) return undefined;
    loadedPublishingResultsRef.current.add(activeDocId);
    let cancelled = false;
    authenticatedFetch(`/api/integrations/publishing-results/${encodeURIComponent(activeDocId)}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message || 'Could not load publishing links.');
        if (cancelled) {
          loadedPublishingResultsRef.current.delete(activeDocId);
          return;
        }
        if (isPublishingResult(result.data)) {
          if (JSON.stringify(savedPublishingResults) !== JSON.stringify(result.data)) {
            setPublishingResults(activeDocId, result.data);
          }
          return;
        }
        const cachedResult = savedPublishingResults;
        if (isPublishingResult(cachedResult)) {
          try {
            await savePublishingResult(activeDocId, cachedResult);
          } catch (error) {
            if (!cancelled) {
              showToast(`Could not migrate saved publishing links to the database: ${error.message}`, 'error');
            }
          }
        }
      })
      .catch((error) => {
        loadedPublishingResultsRef.current.delete(activeDocId);
        if (!cancelled) showToast(error.message || 'Could not load publishing links.', 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [activeDocId, isGuestMode, savedPublishingResults, setPublishingResults, showToast]);

  useEffect(() => {
    if (isGuestMode || !activeDocId || !deployment?.deploymentId || !deploymentNeedsRefresh) return undefined;

    let cancelled = false;
    let timeoutId;
    const checkStatus = async () => {
      try {
        let latestDeployment;
        if (pageMeta?.projectId) {
          latestDeployment = await getProjectDeploymentStatus(pageMeta.projectId);
        } else {
          const response = await authenticatedFetch(
            `/api/integrations/publishing-results/${encodeURIComponent(activeDocId)}?refresh=true`,
            { cache: 'no-store' },
          );
          const result = await response.json();
          if (!response.ok) {
            throw new Error(result.error?.message || 'Could not refresh the Vercel deployment status.');
          }
          if (!isPublishingResult(result.data)) {
            throw new Error('No saved Vercel deployment was found to check.');
          }
          latestDeployment = result.data.deployment;
        }

        if (cancelled) return;
        setDeploymentStatusError('');
        setPublishingResults(activeDocId, { deployment: latestDeployment });
        if (ACTIVE_DEPLOYMENT_STATES.has(String(latestDeployment.deploymentState || '').toUpperCase())) {
          timeoutId = window.setTimeout(checkStatus, 5000);
        }
      } catch (statusError) {
        if (cancelled) return;
        setDeploymentStatusError(statusError.message || 'Could not refresh the Vercel deployment status.');
        timeoutId = window.setTimeout(checkStatus, 10000);
      }
    };

    timeoutId = window.setTimeout(checkStatus, 3000);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [
    activeDocId,
    deployment?.deploymentId,
    deploymentNeedsRefresh,
    isGuestMode,
    pageMeta?.projectId,
    setPublishingResults,
  ]);

  const handleDeployToVercel = async () => {
    if (!integrationConnections.vercel) {
      showToast('Add a Vercel token under Dashboard > Settings first.', 'error');
      return;
    }
    if (!activeDocument || !rows.length) {
      showToast('Add content to the builder before deploying.', 'error');
      return;
    }

    setIsDeploying(true);
    setDeploymentAttemptError('');
    setDeploymentStatusError('');
    setToast(null);
    try {
      if (pageMeta?.projectId) {
        const savedPage = await handleSavePage();
        if (!savedPage?.id) return;
        const projectResponse = await authenticatedFetch(`/api/projects/${encodeURIComponent(pageMeta.projectId)}`);
        const projectResult = await projectResponse.json();
        if (!projectResponse.ok) {
          throw new Error(projectResult.error?.message || 'Could not load the project pages.');
        }
        const activeTheme = useBuilderStore.getState().activeTheme;
        const customRules = tokensToCssRules(activeTheme?.configJson);
        const themeCss = `:root {\n${tokensToCssString(activeTheme?.configJson)}\n}${customRules ? `\n\n${customRules}` : ''}`;
        const result = await deployProjectToVercel(
          pageMeta.projectId,
          projectResult.data.pages || [],
          { id: savedPage.id, rows, globalFont },
          themeCss,
        );
        setPublishingResults(activeDocId, { deployment: result });
        showToast(result.deploymentState === 'READY'
          ? `Project deployment ready: ${result.deploymentUrl || 'deployment succeeded'}`
          : 'Project deployment started. Status will update in the builder.');
        return;
      }

      const pageName = activeDocument.name
        .replace(/[^a-zA-Z0-9 ]/g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join('') || 'MyComponent';
      const jsx = generateJSX(rows, pageName, globalFont);
      const projectName = activeDocument.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'generated-project';
      const response = await authenticatedFetch('/api/integrations/vercel/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: projectName, pageName, jsx }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || 'Could not deploy to Vercel.');
      if (!result.data?.projectId) throw new Error('Vercel did not return deployment details.');
      const publishingResult = { deployment: result.data };
      setPublishingResults(activeDocument.id, publishingResult);
      try {
        await savePublishingResult(activeDocument.id, publishingResult);
        showToast(result.data.deploymentState === 'READY'
          ? `Deployment ready: ${result.data.deploymentUrl || 'deployment succeeded'}`
          : 'Deployment started. Status will update in the builder.');
      } catch (error) {
        showToast(`Deployment started, but could not save its link to the database: ${error.message}`, 'error');
      }
    } catch (error) {
      setDeploymentAttemptError(error.message || 'Could not deploy to Vercel.');
      showToast(error.message || 'Could not deploy to Vercel.', 'error');
    } finally {
      setIsDeploying(false);
    }
  };

  const handleOpenDeploymentLogs = async () => {
    if (!deployment?.deploymentId || deploymentLogsLoading) return;
    setDeploymentLogsOpen(true);
    setDeploymentLogsLoading(true);
    setDeploymentLogsError('');
    setDeploymentLogsCopyError('');
    setDeploymentLogs('');
    setDeploymentLogsCopied(false);
    try {
      const logs = await getVercelDeploymentLogs(deployment.deploymentId, {
        projectId: pageMeta?.projectId,
        documentId: pageMeta?.projectId ? undefined : activeDocId,
      });
      setDeploymentLogs(logs);
    } catch (logsError) {
      setDeploymentLogsError(logsError.message || 'Could not load Vercel deployment logs.');
    } finally {
      setDeploymentLogsLoading(false);
    }
  };

  const handleCopyDeploymentLogs = async () => {
    try {
      await navigator.clipboard.writeText(deploymentLogs);
      setDeploymentLogsCopied(true);
      window.setTimeout(() => setDeploymentLogsCopied(false), 2000);
    } catch (copyError) {
      setDeploymentLogsCopyError(copyError.message || 'Could not copy deployment logs.');
    }
  };

  // Load database page if pageId is in URL
  useEffect(() => {
    if (!pageIdFromUrl) {
      loadedPageIdRef.current = null;
      return;
    }

    if (pageIdFromUrl === 'new') {
      if (loadedPageIdRef.current !== 'new') {
        loadedPageIdRef.current = 'new';
        const name = searchParams.get('name') || 'New Page';
        const slug = searchParams.get('slug') || 'new-page';
        const themeId = searchParams.get('themeId') || '';
        initNewDbPage({ name, slug, themeId });
      }
      return;
    }

    // Only load if not already loaded by this instance to prevent overwriting in-memory edits
    if (loadedPageIdRef.current === pageIdFromUrl) return;

    let cancelled = false;
    const fetchPage = async () => {
      try {
        const res = await authenticatedFetch(`/api/pages/${pageIdFromUrl}`);
        if (!res.ok) throw new Error('Page was not found in database');
        const json = await res.json();
        if (!cancelled && json.data) {
          loadedPageIdRef.current = pageIdFromUrl;
          await loadPageFromDb(json.data);
          showToast(`Loaded page "${json.data.name}" from database.`);
        }
      } catch (err) {
        if (!cancelled) {
          showToast(err.message, 'error');
        }
      }
    };

    fetchPage();
    return () => {
      cancelled = true;
    };
  }, [pageIdFromUrl, initNewDbPage, loadPageFromDb, searchParams, showToast]);

  // Save Page to Database Handler
  const handleSavePage = async (overrideMeta) => {
    const meta = overrideMeta || pageMeta;
    if (!meta?.name?.trim()) {
      setPageSettingsOpen(true);
      return;
    }
    if (!meta?.slug?.trim()) {
      setPageSettingsOpen(true);
      return;
    }

    try {
      setIsSaving(true);

      // Ensure preset themes are persisted before saving the page
      let themeIdToUse = overrideMeta?.themeId || activeTheme?.id || meta.themeId;
      const themeObj = availableThemes.find((t) => t.id === themeIdToUse) || activeTheme;
      const isPreset = !themeIdToUse ||
        String(themeIdToUse).startsWith('preset-') ||
        Boolean(themeObj?.isPreset);

      if (isPreset) {
        const persistedTheme = await ensureUserTheme(themeObj || themeIdToUse);
        if (!persistedTheme?.id) {
          throw new Error('Failed to persist theme for this page.');
        }
        themeIdToUse = persistedTheme.id;

        // Replace in-memory ID with the persisted theme ID before saving
        setPageMeta({ themeId: persistedTheme.id });
        selectTheme(persistedTheme.id);
      } else {
        setPageMeta({ themeId: themeIdToUse });
      }

      const contentJson = {
        rows,
        globalFont,
        customFonts: useBuilderStore.getState().customFonts,
        device: useBuilderStore.getState().device,
        themeId: themeIdToUse,
      };

      if (activeDbPageId) {
        if (!themeIdToUse) {
          throw new Error('Please select a theme before saving.');
        }
        // Update existing page in database
        const res = await authenticatedFetch(`/api/pages/${activeDbPageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            contentJson,
            themeId: themeIdToUse,
            status: meta.status || 'DRAFT',
          }),
        });

        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || 'Failed to update page in database');
        }

        setPageMeta({ ...json.data, themeId: themeIdToUse });
        showToast(`Page "${json.data.name}" saved to database!`);
        setPageSettingsOpen(false);
        return json.data;
      } else {
        const res = await authenticatedFetch('/api/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            themeId: themeIdToUse,
            contentJson,
            status: meta.status || 'DRAFT',
          }),
        });

        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || 'Failed to create page in database');
        }

        loadedPageIdRef.current = json.data.id;
        setActiveDbPageId(json.data.id);
        setPageMeta({ ...json.data, themeId: themeIdToUse });
        window.history.replaceState(null, '', `/custom-builder?pageId=${json.data.id}`);
        showToast(`Page "${json.data.name}" created and saved!`);
        setPageSettingsOpen(false);
        return json.data;
      }
    } catch (err) {
      console.error('Save page error:', err);
      showToast(err.message, 'error');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAsPage = () => {
    const name = activeDocument?.name?.trim() || 'Component page';
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'component-page';

    initNewDbPage({
      name,
      slug,
      themeId: activeTheme?.id || '',
      rows,
    });
    setPageSettingsOpen(true);
    setPreviewOpen(false);
  };

  // Publish or Preview as Published Handler in Page Builder
  const handlePublishOrPreviewPage = async (openAfterPublish = false, republish = false) => {
    if (!republish && pageMeta?.status === 'PUBLISHED' && pageMeta?.slug) {
      window.open(getPublishedPagePath(pageMeta), '_blank', 'noopener,noreferrer');
      return;
    }

    const meta = pageMeta;
    if (republish && (!activeDbPageId || meta?.status !== 'PUBLISHED')) {
      showToast('This page cannot be republished until it is saved and published.', 'error');
      return;
    }
    if (!meta?.name?.trim() || !meta?.slug?.trim()) {
      setPageSettingsOpen(true);
      return;
    }

    try {
      setIsPublishingPage(true);

      let themeIdToUse = activeTheme?.id || meta.themeId;
      const themeObj = availableThemes.find((t) => t.id === themeIdToUse) || activeTheme;
      const isPreset = !themeIdToUse ||
        String(themeIdToUse).startsWith('preset-') ||
        Boolean(themeObj?.isPreset);

      if (isPreset) {
        const persistedTheme = await ensureUserTheme(themeObj || themeIdToUse);
        if (!persistedTheme?.id) {
          throw new Error('Failed to persist theme for this page.');
        }
        themeIdToUse = persistedTheme.id;
        setPageMeta({ themeId: persistedTheme.id });
        selectTheme(persistedTheme.id);
      } else {
        setPageMeta({ themeId: themeIdToUse });
      }

      const contentJson = {
        rows,
        globalFont,
        customFonts: useBuilderStore.getState().customFonts,
        device: useBuilderStore.getState().device,
        themeId: themeIdToUse,
      };

      let targetPageId = activeDbPageId;
      if (targetPageId) {
        const patchRes = await authenticatedFetch(`/api/pages/${targetPageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            contentJson,
            themeId: themeIdToUse,
          }),
        });
        const patchJson = await patchRes.json();
        if (!patchRes.ok) {
          throw new Error(patchJson.error?.message || 'Failed to save page before publishing');
        }
      } else {
        const createRes = await authenticatedFetch('/api/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            themeId: themeIdToUse,
            contentJson,
            status: 'PUBLISHED',
          }),
        });
        const createJson = await createRes.json();
        if (!createRes.ok) {
          throw new Error(createJson.error?.message || 'Failed to create and publish page');
        }
        targetPageId = createJson.data.id;
        loadedPageIdRef.current = targetPageId;
        setActiveDbPageId(targetPageId);
        window.history.replaceState(null, '', `/custom-builder?pageId=${targetPageId}`);
      }

      const publishRes = await authenticatedFetch(`/api/pages/${targetPageId}/publish`, {
        method: 'POST',
      });
      const publishJson = await publishRes.json();
      if (!publishRes.ok) {
        throw new Error(publishJson.error?.message || 'Failed to publish page');
      }

      setPageMeta({ ...publishJson.data, themeId: themeIdToUse, status: 'PUBLISHED' });
      showToast(republish
        ? `Page "${publishJson.data.name}" has been republished with the latest changes.`
        : `Page "${publishJson.data.name}" is now Published!`);
      if (openAfterPublish === true && publishJson.data?.slug) {
        window.open(getPublishedPagePath({ ...pageMeta, ...publishJson.data }), '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      console.error('Publish page error:', err);
      showToast(err.message, 'error');
    } finally {
      setIsPublishingPage(false);
    }
  };

  const handleRepublishPage = async () => {
    setIsRepublishingPage(true);
    try {
      await handlePublishOrPreviewPage(false, true);
    } finally {
      setIsRepublishingPage(false);
    }
  };

  // Change Published Page back to Draft (and optionally open the Draft view in a separate page)
  const handleChangePageToDraft = async (openAfterDraft = false) => {
    const meta = pageMeta;
    if (!meta?.name?.trim() || !meta?.slug?.trim()) {
      setPageSettingsOpen(true);
      return;
    }

    try {
      setIsPublishingPage(true);

      let themeIdToUse = activeTheme?.id || meta.themeId;
      const themeObj = availableThemes.find((t) => t.id === themeIdToUse) || activeTheme;
      const isPreset = !themeIdToUse ||
        String(themeIdToUse).startsWith('preset-') ||
        Boolean(themeObj?.isPreset);

      if (isPreset) {
        const persistedTheme = await ensureUserTheme(themeObj || themeIdToUse);
        if (!persistedTheme?.id) {
          throw new Error('Failed to persist theme for this page.');
        }
        themeIdToUse = persistedTheme.id;
        setPageMeta({ themeId: persistedTheme.id });
        selectTheme(persistedTheme.id);
      } else {
        setPageMeta({ themeId: themeIdToUse });
      }

      const contentJson = {
        rows,
        globalFont,
        customFonts: useBuilderStore.getState().customFonts,
        device: useBuilderStore.getState().device,
        themeId: themeIdToUse,
      };

      let targetPageId = activeDbPageId;
      let updatedPageData = null;

      if (targetPageId) {
        const res = await authenticatedFetch(`/api/pages/${targetPageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            contentJson,
            themeId: themeIdToUse,
            status: 'DRAFT',
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || 'Failed to change page status to Draft');
        }
        updatedPageData = json.data;
      } else {
        const createRes = await authenticatedFetch('/api/pages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: meta.name.trim(),
            slug: meta.slug.trim(),
            themeId: themeIdToUse,
            contentJson,
            status: 'DRAFT',
          }),
        });
        const createJson = await createRes.json();
        if (!createRes.ok) {
          throw new Error(createJson.error?.message || 'Failed to save draft page');
        }
        updatedPageData = createJson.data;
        targetPageId = updatedPageData.id;
        loadedPageIdRef.current = targetPageId;
        setActiveDbPageId(targetPageId);
        window.history.replaceState(null, '', `/custom-builder?pageId=${targetPageId}`);
      }

      setPageMeta({ ...updatedPageData, themeId: themeIdToUse, status: 'DRAFT' });
      showToast(`Page "${updatedPageData.name}" is now Unpublished.`);
      if (openAfterDraft === true && updatedPageData?.slug) {
        window.open(`${getPublishedPagePath({ ...pageMeta, ...updatedPageData })}?mode=draft`, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      console.error('Unpublish page error:', err);
      showToast(err.message, 'error');
    } finally {
      setIsPublishingPage(false);
    }
  };

  const handleOpenPublishedUrl = () => {
    if (pageMeta?.status !== 'PUBLISHED') {
      showToast('This page is currently Unpublished. Please publish the page first before opening it.', 'error');
      return;
    }
    if (pageMeta?.slug) {
      window.open(getPublishedPagePath(pageMeta), '_blank', 'noopener,noreferrer');
    }
  };

  useEffect(() => {
    if (!isGuestMode) fetchThemes();
  }, [fetchThemes, isGuestMode]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleSaveComponent = async (event) => {
    event.preventDefault();
    const name = componentName.trim();
    if (!name) return;

    const activeDocument = documents.find((document) => document.id === activeDocId);
    if (!activeDocument) {
      showToast('Create a component before saving.', 'error');
      return;
    }

    try {
      setIsSavingComponent(true);
      const contentJson = {
        rows,
        globalFont,
        customFonts: useBuilderStore.getState().customFonts,
        device: useBuilderStore.getState().device,
      };
      const isExistingComponent = Boolean(activeDocument.dbComponentId);
      const response = await authenticatedFetch(
        isExistingComponent ? `/api/components/${activeDocument.dbComponentId}` : '/api/components',
        {
          method: isExistingComponent ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, contentJson }),
        },
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error?.message || 'Failed to save component.');
      }

      markComponentSaved(result.data);
      setSaveComponentOpen(false);
      window.dispatchEvent(new Event('components:saved'));
      showToast(`Component "${result.data.name}" saved to your library.`);
    } catch (error) {
      console.error('Save component error:', error);
      showToast(error.message, 'error');
    } finally {
      setIsSavingComponent(false);
    }
  };

  // Collision detection: prefer column / root drop zones 
  const collisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) {
      const candidates = pointerCollisions
        .map((c) => {
          const id = String(c.id);
          const colParsed = id.startsWith('col::') ? parseColDroppableId(id) : null;
          const rootParsed = (id === 'canvas-root' || id.startsWith('root::')) ? parseRootDroppableId(id) : null;
          const parsed = colParsed || rootParsed;
          if (!parsed) return null;
          return { collision: c, depth: parsed.hops.length, isCol: !!colParsed };
        })
        .filter(Boolean);

      if (candidates.length > 0) {
        candidates.sort((a, b) => {
          if (b.depth !== a.depth) return b.depth - a.depth;
          return (b.isCol ? 1 : 0) - (a.isCol ? 1 : 0);
        });
        return [candidates[0].collision];
      }
    }
    return rectIntersection(args);
  };

  const handleDragStart = ({ active }) => {
    setActiveDrag({ id: active.id, data: active.data.current });
  };

  const handleDragEnd = ({ active, over }) => {
    setActiveDrag(null);
    if (!over) return;

    const activeData = active.data.current;
    const overId = String(over.id);

    if (activeData?.dragType === DRAG_TYPES.LAYOUT) {
      const rootParsed = parseRootDroppableId(overId);
      if (rootParsed) { addRow(activeData.cols, rootParsed.hops); return; }

      const colParsed = parseColDroppableId(overId);
      if (colParsed) {
        const wrapperId = addElement(colParsed.colId, 'container');
        if (wrapperId) {
          updateElement(wrapperId, { bg: 'transparent', bordered: false, padding: 'sm', isNestWrapper: true });
          addRow(activeData.cols, [...colParsed.hops, wrapperId]);
        }
        return;
      }
      return;
    }

    if (activeData?.dragType === DRAG_TYPES.SAVED_COMPONENT) {
      const colParsed = parseColDroppableId(overId);
      const rootParsed = parseRootDroppableId(overId);
      const insertedCount = colParsed
        ? insertRows(activeData.rows, colParsed.hops, colParsed.rowId)
        : rootParsed
          ? insertRows(activeData.rows, rootParsed.hops)
          : 0;

      if (insertedCount > 0) {
        showToast(`Added "${activeData.componentName}" to the page.`);
      } else {
        showToast('This saved component has no rows to add.', 'error');
      }
      return;
    }

    // 2. Element / block palette → column 
    if (activeData?.dragType === DRAG_TYPES.ELEMENT) {
      const colParsed = parseColDroppableId(overId);
      if (colParsed) { addElement(colParsed.colId, activeData.elementType); return; }

      const rootParsed = parseRootDroppableId(overId);
      if (rootParsed) {
        const localRows = getRowsAtHops(rows, rootParsed.hops);
        if (localRows.length > 0) {
          const lastRow = localRows[localRows.length - 1];
          addElement(lastRow.cols[0].id, activeData.elementType);
        }
      }
      return;
    }

    // 3. Canvas element reorder / move (any depth)
    if (activeData?.elementId) {
      const elId = activeData.elementId;

      const colParsed = parseColDroppableId(overId);
      if (colParsed) {
        moveElement(elId, colParsed.colId, -1);
        return;
      }

      // Dropped over another element
      const toId = over.id;
      if (toId === elId) return;

      const fromLoc = findElementLocation(elId);
      const toLoc = findElementLocation(toId);
      if (!fromLoc || !toLoc) return;

      if (fromLoc.colId === toLoc.colId) {
        const localRows = getRowsAtHops(rows, fromLoc.hops);
        const row = localRows.find((r) => r.id === fromLoc.rowId);
        const col = row?.cols.find((c) => c.id === fromLoc.colId);
        if (!col) return;
        const oldIdx = col.elements.findIndex((e) => e.id === elId);
        const newIdx = col.elements.findIndex((e) => e.id === toId);
        if (oldIdx !== -1 && newIdx !== -1 && oldIdx !== newIdx) {
          reorderElements(fromLoc.colId, oldIdx, newIdx);
        }
      } else {
        const localRows = getRowsAtHops(rows, toLoc.hops);
        const row = localRows.find((r) => r.id === toLoc.rowId);
        const col = row?.cols.find((c) => c.id === toLoc.colId);
        const toIdx = col?.elements.findIndex((e) => e.id === toId) ?? -1;
        moveElement(elId, toLoc.colId, toIdx);
      }
    }
  };

  // Keyboard shortcuts: undo / redo / delete
  const handleKeyDown = useCallback((e) => {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;

    const isMeta = e.ctrlKey || e.metaKey;

    if (isMeta && e.key.toLowerCase() === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
      return;
    }
    if (isMeta && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
      e.preventDefault();
      redo();
      return;
    }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
      e.preventDefault();
      if (selectedType === 'element') removeElement(selectedId);
      else if (selectedType === 'row') removeRow(selectedId);
    }
  }, [selectedId, selectedType, undo, redo, removeElement, removeRow]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  useEffect(() => {
    loadGoogleFont(globalFont);
  }, [globalFont]);

  // Drag overlay preview
  const overlayContent = () => {
    if (!activeDrag) return null;
    const { data } = activeDrag;

    if (data?.dragType === DRAG_TYPES.ELEMENT) {
      const el = makeElement(data.elementType);
      return (
        <div className="bg-white border border-blue-400 rounded-lg shadow-xl p-3 opacity-90 min-w-[140px] scale-[1.02]">
          <ElementPreview el={el} isSelected={false} device="desktop" />
        </div>
      );
    }

    if (data?.dragType === DRAG_TYPES.LAYOUT) {
      return (
        <div className="bg-blue-50 border border-blue-400 rounded-lg shadow-xl px-4 py-2.5 opacity-90">
          <span className="text-sm text-blue-700 font-medium">{data.cols}-column row</span>
        </div>
      );
    }

    if (data?.dragType === DRAG_TYPES.SAVED_COMPONENT) {
      return (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-white px-4 py-3 shadow-xl opacity-90">
          <span className="text-sm font-medium text-emerald-700">{data.componentName}</span>
          <span className="text-xs text-gray-400">Component</span>
        </div>
      );
    }

    if (data?.elementId) {
      const findDeep = (rowsArr) => {
        for (const r of rowsArr) for (const c of r.cols) {
          for (const e of c.elements) {
            if (e.id === data.elementId) return e;
            if (e.rows) {
              const found = findDeep(e.rows);
              if (found) return found;
            }
          }
        }
        return null;
      };
      const foundEl = findDeep(rows);
      if (foundEl) return (
        <div className="bg-white border border-blue-400 rounded-lg shadow-xl p-3 opacity-90 min-w-[140px] scale-[1.02]">
          <ElementPreview el={foundEl} isSelected={false} device="desktop" />
        </div>
      );
    }

    return null;
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex flex-col h-screen overflow-hidden bg-gray-50" style={{ fontFamily: globalFont, }}>
        <Toolbar
          guestMode={isGuestMode}
          onExport={() => setExportOpen(true)}
          onExportJson={() => setExportJsonOpen(true)}
          onImportJson={() => setImportJsonOpen(true)}
          onPreview={() => setPreviewOpen(true)}
          onDeployVercel={!isComponentMode ? handleDeployToVercel : undefined}
          vercelConnected={Boolean(integrationConnections.vercel)}
          isDeploying={isDeploying || deploymentInProgress}
          deploymentState={deploymentAttemptError ? 'ERROR' : deploymentState}
          canUndo={canUndo()}
          canRedo={canRedo()}
          onSavePage={!isComponentMode ? () => handleSavePage() : undefined}
          isSaving={!isComponentMode && isSaving}
          pageMeta={pageMeta}
          onPublishPage={!isComponentMode ? handlePublishOrPreviewPage : undefined}
          onRepublishPage={!isComponentMode ? handleRepublishPage : undefined}
          isRepublishingPage={!isComponentMode && isRepublishingPage}
          onChangeToDraft={!isComponentMode ? handleChangePageToDraft : undefined}
          onOpenPublishedUrl={!isComponentMode ? handleOpenPublishedUrl : undefined}
          isPublishingPage={!isComponentMode && isPublishingPage}
          onEditPageSettings={() => setPageSettingsOpen(true)}

        />
        {manualFallback && (
          <div
            role="status"
            className="flex flex-wrap items-start gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{manualFallback.message}</p>
              {manualFallback.prompt && (
                <details className="mt-1">
                  <summary className="cursor-pointer font-medium">Your original request</summary>
                  <p className="mt-1 whitespace-pre-wrap">{manualFallback.prompt}</p>
                </details>
              )}
              {manualFallback.referenceImage && (
                <button
                  type="button"
                  onClick={() => {
                    const objectUrl = URL.createObjectURL(manualFallback.referenceImage);
                    window.open(objectUrl, '_blank', 'noopener,noreferrer');
                    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
                  }}
                  className="mt-2 inline-flex items-center gap-1 font-medium underline underline-offset-2"
                >
                  View the uploaded design reference
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setManualFallback(null)}
              className="shrink-0 rounded px-2 py-1 font-medium hover:bg-amber-100"
            >
              Dismiss
            </button>
          </div>
        )}
        {!isComponentMode && (deployment || deploymentAttemptError || deploymentStatusError) && (
          <div
            role={deploymentFailed || deploymentAttemptError ? 'alert' : 'status'}
            className={`flex flex-wrap items-center gap-x-5 gap-y-1 border-b px-4 py-2 text-xs ${
              deploymentFailed || deploymentAttemptError
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : deploymentState === 'READY'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-blue-200 bg-blue-50 text-blue-900'
            }`}
          >
            <strong>
              Vercel deployment:{' '}
              {deploymentAttemptError
                ? 'Failed to start'
                : deploymentFailed
                  ? `Failed (${deploymentState})`
                  : deploymentState === 'READY'
                    ? 'Succeeded'
                    : deploymentInProgress
                      ? `In progress (${deploymentState})`
                      : deploymentState || 'Status unavailable'}
            </strong>
            {deploymentFailed && deployment?.deploymentErrorCode && (
              <span>Error code: {deployment.deploymentErrorCode}</span>
            )}
            {deploymentFailed && deployment?.deploymentId && (
              <button
                type="button"
                onClick={handleOpenDeploymentLogs}
                className="font-semibold underline underline-offset-2"
              >
                View full error details
              </button>
            )}
            {deploymentStatusError && (
              <span>Could not refresh status: {deploymentStatusError}</span>
            )}
            {deploymentInProgress && <span>Checking for updates automatically…</span>}
            {deployment?.deploymentUrl && (
              <a className="font-semibold underline" href={deployment.deploymentUrl} target="_blank" rel="noreferrer">
                {deploymentFailed ? 'View failed deployment / build logs' : 'Open deployed page'}
              </a>
            )}
            {deploymentFailed && deployment?.projectUrl && (
              <a className="font-semibold underline" href={deployment.projectUrl} target="_blank" rel="noreferrer">
                Open Vercel dashboard
              </a>
            )}
            {(deploymentFailed || deploymentAttemptError) && (
              <span>Fix the issue, then use Retry deployment in the toolbar.</span>
            )}
          </div>
        )}
        <div className="flex flex-1 min-h-0">
          <Sidebar
            guestMode={isGuestMode}
            onSaveComponent={!isGuestMode && canSaveAsComponent ? () => {
              const activeDocument = documents.find((document) => document.id === activeDocId);
              setComponentName(activeDocument?.name || 'My Component');
              setSaveComponentOpen(true);
            } : undefined}
            isSavingComponent={!isGuestMode && canSaveAsComponent && isSavingComponent}
          />
          <Canvas />
          <PropsPanel guestMode={isGuestMode} />
        </div>
      </div>

      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)' }}>
        {overlayContent()}
      </DragOverlay>

      <ExportModal
        key={exportOpen ? 'export-open' : 'export-closed'}
        open={exportOpen}
        onClose={handleClose}
      />
      <ExportJsonModal open={exportJsonOpen} onClose={() => setExportJsonOpen(false)} />
      <ImportJsonModal open={importJsonOpen} onClose={() => setImportJsonOpen(false)} />
      <PreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onSaveAsPage={isComponentMode ? handleSaveAsPage : undefined}
      />
      {canUseAiAssistant && (
        <button
          type="button"
          onClick={openAiAssistant}
          aria-label="Ask AI about this page"
          aria-expanded={aiAssistantOpen}
          className={`fixed bottom-6 right-6 z-[60] inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 via-indigo-600 to-fuchsia-600 px-5 py-3.5 text-sm font-semibold text-white shadow-xl shadow-violet-900/20 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 ${
            aiAssistantOpen ? 'pointer-events-none translate-y-2 scale-90 opacity-0' : 'translate-y-0 scale-100 opacity-100'
          }`}
        >
          <Sparkles size={18} />
          Ask AI
        </button>
      )}
      <PageReviewPanel
        key={`${activeDbPageId || 'page'}-${pageReviewSession}`}
        open={aiEnabled && pageReviewOpen}
        onClose={() => setPageReviewOpen(false)}
        page={{
          pageName: pageMeta?.name,
          rows,
          globalFont,
          theme: activeTheme,
        }}
      />
      <PageAssistantPanel
        key={`${activeDocId || 'page'}-${aiAssistantSession}`}
        open={aiEnabled && aiAssistantOpen}
        onClose={() => setAiAssistantOpen(false)}
        onReviewPage={() => {
          setAiAssistantOpen(false);
          setPageReviewSession((session) => session + 1);
          setPageReviewOpen(true);
        }}
        page={{
          pageName: pageMeta?.name,
          rows,
          globalFont,
          theme: activeTheme,
          sourcePrompt: activeDocument?.sourcePrompt || '',
        }}
      />

      {deploymentLogsOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setDeploymentLogsOpen(false);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="deployment-logs-title"
            className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <h2 id="deployment-logs-title" className="text-base font-semibold text-slate-900">
                  Full Vercel deployment logs
                </h2>
                <p className="mt-1 truncate font-mono text-xs text-slate-500">
                  {deployment?.deploymentId}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyDeploymentLogs}
                  disabled={deploymentLogsLoading || !deploymentLogs}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {deploymentLogsCopied ? 'Copied' : 'Copy logs'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeploymentLogsOpen(false)}
                  aria-label="Close deployment logs"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="min-h-0 flex-1 overflow-auto bg-slate-950 p-4">
              {deploymentLogsLoading && (
                <p role="status" className="text-sm text-slate-300">Loading full Vercel logs…</p>
              )}
              {deploymentLogsError && (
                <p role="alert" className="mb-3 rounded-lg bg-rose-950/70 p-3 text-sm text-rose-200">
                  {deploymentLogsError}
                </p>
              )}
              {deploymentLogsCopyError && (
                <p role="alert" className="mb-3 rounded-lg bg-rose-950/70 p-3 text-sm text-rose-200">
                  {deploymentLogsCopyError}
                </p>
              )}
              {!deploymentLogsLoading && !deploymentLogsError && (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-5 text-slate-100">
                  {deploymentLogs || 'Vercel returned no console output for this deployment.'}
                </pre>
              )}
            </div>
            <footer className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
              Logs are fetched from Vercel when requested and are not stored by the builder.
            </footer>
          </section>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast && (
        <div
          className={`fixed ${canUseAiAssistant ? 'bottom-24' : 'bottom-6'} right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl text-xs font-semibold text-white animate-in fade-in slide-in-from-bottom-3 ${toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
            }`}
        >
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} className="ml-2 text-white/80 hover:text-white">
            <X size={13} />
          </button>
        </div>
      )}

      {/* Page Settings Modal */}
      {pageSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <FileText size={16} className="text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">Page Properties</h3>
              </div>
              <button
                onClick={() => setPageSettingsOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X size={15} />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Page Name *
                </label>
                <input
                  type="text"
                  value={pageMeta?.name || ''}
                  onChange={(e) => {
                    const name = e.target.value;
                    const slug = name
                      .toLowerCase()
                      .trim()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '');
                    setPageMeta({ name, slug });
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  URL Route Slug *
                </label>
                <div className="flex items-center rounded-lg border border-slate-300 overflow-hidden bg-slate-50">
                  <span className="px-2.5 py-2 text-xs text-slate-400 font-mono bg-slate-100 border-r border-slate-200">
                    /{pageMeta?.projectSlug ? `${pageMeta.projectSlug}/` : ''}
                  </span>
                  <input
                    type="text"
                    value={pageMeta?.slug || ''}
                    onChange={(e) => setPageMeta({ slug: e.target.value })}
                    className="flex-1 px-3 py-2 text-xs bg-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Page Theme
                </label>
                <select
                  value={pageMeta?.themeId || activeTheme?.id || ''}
                  onChange={(e) => {
                    const chosenId = e.target.value;
                    if (chosenId) {
                      selectTheme(chosenId);
                      setPageMeta({ themeId: chosenId });
                    }
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {availableThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.isPreset ? '(Preset)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPageSettingsOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleSavePage()}
                  disabled={isSaving}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs"
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {saveComponentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveComponent}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="border-b border-slate-100 bg-slate-50 px-5 py-4">
              <h3 className="text-sm font-semibold text-slate-800">
                {documents.find((document) => document.id === activeDocId)?.dbComponentId
                  ? 'Save Component Changes'
                  : 'Save Component'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Save this component to your reusable component library.
              </p>
            </div>
            <div className="p-5">
              <label htmlFor="saved-component-name" className="mb-1 block text-xs font-medium text-slate-700">
                Component name
              </label>
              <input
                id="saved-component-name"
                autoFocus
                required
                maxLength={120}
                value={componentName}
                onChange={(event) => setComponentName(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
              <button
                type="button"
                onClick={() => setSaveComponentOpen(false)}
                disabled={isSavingComponent}
                className="rounded-lg px-3.5 py-2 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingComponent || !componentName.trim()}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {isSavingComponent ? 'Saving...' : 'Save Component'}
              </button>
            </div>
          </form>
        </div>
      )}

      {isThemeModalOpen && <ThemeModal onClose={closeThemeModal} />}
    </DndContext>
  );
}
