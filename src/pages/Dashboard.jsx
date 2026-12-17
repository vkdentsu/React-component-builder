import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
    LayoutDashboard,
    FileText,
    Palette,
    Image as ImageIcon,
    Settings,
    Plus,
    Search,
    Edit3,
    Trash2,
    Copy,
    ChevronDown,
    Eye,
    User,
    Sliders,
    Sparkles,
    HelpCircle,
    LogOut,
    X,
    AlertCircle,
    CheckCircle2,
    Database,
    Activity,
    Code2,
    FolderKanban,
    FolderInput,
    RefreshCw,
    Globe,
    Upload,
} from 'lucide-react';
import { authenticatedFetch, getApiUrl } from '../utils/api';
import { clearAuthSession, getAuthUser, saveAuthUser } from '../utils/auth';
import { ensureUserTheme } from '../utils/ensureUserTheme';
import { BUILT_IN_PRESET_THEMES, mergeThemes } from '../utils/themeDefaults';
import useBuilderStore, { createPageTemplateRows, PAGE_TEMPLATES } from '../store/builderStore';
import ConfigurationAndThemes from "./ConfigurationAndThemes";
import MediaAssets from "../components/MediaAssets";
import Projects from "./Projects";
import SavedComponentPreviewModal from "../components/SavedComponentPreviewModal";
import SavedPagePreviewModal from "../components/SavedPagePreviewModal";
import { generateJSX } from "../utils/codeGen";
import useAiMode from "../context/useAiMode";

const isDesignConvertedPage = (page) => page.contentJson?.type === 'generated-jsx';
const isDesignConvertedComponent = (component) =>
    component.contentJson?.type === 'generated-jsx' ||
    component.contentJson?.rows?.some((row) =>
        row.cols?.some((column) =>
            column.elements?.some((element) => element.type === 'generated-jsx')
        )
    );

export default function Dashboard({ initialTab = 'dashboard' }) {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        aiEnabled,
        loading: aiModeLoading,
        saving: aiModeSaving,
        loadError: aiModeLoadError,
        updateAiEnabled,
    } = useAiMode();
    const [aiModeSaveError, setAiModeSaveError] = useState('');
    const [aiModeMessage, setAiModeMessage] = useState('');

    // Tab State: dashboard | projects | pages | themes | media | settings
    const determineInitialTab = () => {
        if (initialTab && ['dashboard', 'projects', 'pages', 'themes', 'media', 'settings'].includes(initialTab)) {
            return initialTab;
        }
        const path = location.pathname.replace('/', '').toLowerCase();
        if (['dashboard', 'projects', 'pages', 'themes', 'media', 'settings'].includes(path)) {
            return path;
        }
        return 'dashboard';
    };

    const [activeTab, setActiveTab] = useState(determineInitialTab);
    const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
    if (prevInitialTab !== initialTab) {
        setPrevInitialTab(initialTab);
        setActiveTab(determineInitialTab());
    }

    const [profileOpen, setProfileOpen] = useState(false);
    const profileRef = useRef(null);
    const [currentUser, setCurrentUser] = useState(getAuthUser);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [profileName, setProfileName] = useState('');
    const [profileImage, setProfileImage] = useState(null);
    const [profileError, setProfileError] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);
    const [integrationConnections, setIntegrationConnections] = useState({ vercel: null });
    const [integrationTokens, setIntegrationTokens] = useState({ vercel: '' });
    const [savingIntegration, setSavingIntegration] = useState(null);
    const [integrationLoading, setIntegrationLoading] = useState(true);
    const [integrationError, setIntegrationError] = useState('');
    const [integrationMessage, setIntegrationMessage] = useState('');
    const profileDisplayName = currentUser?.name?.trim() || currentUser?.email || 'Your profile';

    useEffect(() => {
        let isMounted = true;
        authenticatedFetch('/api/integrations/connections')
            .then(async (response) => {
                const result = await response.json();
                if (!response.ok) {
                    throw new Error(result.error?.message || 'Could not load connected providers.');
                }
                if (isMounted) setIntegrationConnections(result.data || { vercel: null });
            })
            .catch((err) => {
                if (isMounted) setIntegrationError(err.message || 'Could not load connected providers.');
            })
            .finally(() => {
                if (isMounted) setIntegrationLoading(false);
            });
        return () => {
            isMounted = false;
        };
    }, []);

    // Database Data States
    const [pages, setPages] = useState([]);
    const [components, setComponents] = useState([]);
    const [projects, setProjects] = useState([]);
    const [themes, setThemes] = useState([]);
    const [health, setHealth] = useState({ status: 'checking', database: 'checking' });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Search & Filter for Pages
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | DRAFT | PUBLISHED

    // Create Page Modal State
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [newPageName, setNewPageName] = useState('');
    const [newPageSlug, setNewPageSlug] = useState('');
    const [newPageThemeId, setNewPageThemeId] = useState('');
    const [newPageTemplateId, setNewPageTemplateId] = useState('');
    const [creatingPage, setCreatingPage] = useState(false);
    const [createError, setCreateError] = useState('');

    // Delete Confirmation Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [resourceToDelete, setResourceToDelete] = useState(null);
    const [deleteResourceType, setDeleteResourceType] = useState('page');
    const [deleting, setDeleting] = useState(false);

    // Notification Toast
    const [toast, setToast] = useState(null);
    const [openingComponentId, setOpeningComponentId] = useState(null);
    const [openingDesignComponentId, setOpeningDesignComponentId] = useState(null);
    const [previewComponentId, setPreviewComponentId] = useState(null);
    const [openingPageId, setOpeningPageId] = useState(null);
    const [previewingPageId, setPreviewingPageId] = useState(null);
    const [previewPage, setPreviewPage] = useState(null);
    const [updatingPageThemeId, setUpdatingPageThemeId] = useState(null);
    const [publishingPageId, setPublishingPageId] = useState(null);
    const [pageToMove, setPageToMove] = useState(null);
    const [moveProjectId, setMoveProjectId] = useState('');
    const [movingPage, setMovingPage] = useState(false);
    const [moveError, setMoveError] = useState('');

    const allAvailableThemes = useMemo(() => {
        return mergeThemes(
            themes.length > 0 ? themes : useBuilderStore.getState().availableThemes,
            BUILT_IN_PRESET_THEMES
        );
    }, [themes]);

    const getPageTheme = (page) => {
        return allAvailableThemes.find((t) => t.id === page.themeId) ||
            page.theme ||
            allAvailableThemes[0];
    };

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3500);
    };

    const handleAiModeChange = async (event) => {
        const enabled = event.target.checked;
        setAiModeSaveError('');
        setAiModeMessage('');
        try {
            const savedValue = await updateAiEnabled(enabled);
            setAiModeMessage(savedValue
                ? 'AI features are enabled for your account.'
                : 'Manual-only mode is enabled. AI features are turned off.');
        } catch (modeError) {
            setAiModeSaveError(modeError.message || 'Could not save your AI mode setting.');
        }
    };

    // Click outside listener for profile dropdown
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) {
                setProfileOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Fetch initial data
    const loadData = () => {
        setLoading(true);
        setError(null);
        return Promise.all([
            authenticatedFetch('/api/pages').then((r) => r.json()),
            authenticatedFetch('/api/projects').then((r) => r.json()),
            authenticatedFetch('/api/components').then((r) => r.json()),
            useBuilderStore.getState().fetchThemes(),
            authenticatedFetch('/api/auth/me').then((r) => r.json()),
            fetch(getApiUrl('/api/health')).then((r) => r.json()).catch(() => ({ status: 'error', database: 'unavailable' })),
        ]).then(([pagesRes, projectsRes, componentsRes, themesRes, userRes, healthRes]) => {
            if (pagesRes.data) setPages(pagesRes.data);
            if (projectsRes.data) setProjects(projectsRes.data);
            if (componentsRes.data) setComponents(componentsRes.data);
            if (themesRes) {
                setThemes(Array.isArray(themesRes) ? themesRes : (themesRes.data || []));
            }
            if (userRes.data?.user) {
                setCurrentUser(userRes.data.user);
                saveAuthUser(userRes.data.user);
            }
            if (healthRes) setHealth(healthRes);
        }).catch((err) => {
            console.error('Failed to load dashboard data:', err);
            setError('Could not connect to the backend API. Please make sure the server is running on port 3001.');
        }).finally(() => {
            setLoading(false);
        });
    };

    const handleRefresh = () => {
        loadData();
    };

    const handleOpenComponent = async (componentId) => {
        setOpeningComponentId(componentId);
        try {
            const response = await authenticatedFetch(`/api/components/${componentId}`);
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || 'Could not open this component.');
            }
            useBuilderStore.getState().loadComponentFromDb(result.data);
            navigate('/custom-builder');
        } catch (err) {
            showToast(err.message || 'Could not open this component.', 'error');
        } finally {
            setOpeningComponentId(null);
        }
    };

    const handleViewComponentDesign = async (componentId) => {
        setOpeningDesignComponentId(componentId);
        try {
            const response = await authenticatedFetch(`/api/components/${componentId}`);
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || 'Could not open this component design.');
            }

            const component = result.data;
            if (!Array.isArray(component?.contentJson?.rows)) {
                throw new Error('This component has no saved builder content to show.');
            }

            const baseName = component.contentJson.baseName ||
                component.name.replace(/(?:JSX|Edit)$/, '') ||
                component.name;
            const isJsxComponent = component.contentJson.type === 'generated-jsx' &&
                typeof component.contentJson.jsx === 'string';
            navigate('/generated', {
                state: {
                    pageName: baseName,
                    generatedJSX: isJsxComponent
                        ? component.contentJson.jsx
                        : generateJSX(
                            component.contentJson.rows,
                            baseName,
                            component.contentJson.globalFont
                        ),
                    generatedBuilderDocument: {
                        name: baseName,
                        rows: component.contentJson.rows,
                        globalFont: component.contentJson.globalFont || "'Inter', sans-serif",
                        customFonts: component.contentJson.customFonts || [],
                        device: component.contentJson.device || "desktop",
                    },
                    savedJsxComponentId: isJsxComponent ? component.id : null,
                    savedComponentId: isJsxComponent ? null : component.id,
                },
            });
        } catch (err) {
            showToast(err.message || 'Could not open this component design.', 'error');
        } finally {
            setOpeningDesignComponentId(null);
        }
    };

    const handleCreateComponent = () => {
        useBuilderStore.getState().newComponent();
        navigate('/custom-builder');
    };

    useEffect(() => {
        let isMounted = true;
        Promise.all([
            authenticatedFetch('/api/pages').then((r) => r.json()),
            authenticatedFetch('/api/projects').then((r) => r.json()),
            authenticatedFetch('/api/components').then((r) => r.json()),
            useBuilderStore.getState().fetchThemes(),
            authenticatedFetch('/api/auth/me').then((r) => r.json()),
            fetch(getApiUrl('/api/health')).then((r) => r.json()).catch(() => ({ status: 'error', database: 'unavailable' })),
        ]).then(([pagesRes, projectsRes, componentsRes, themesRes, userRes, healthRes]) => {
            if (!isMounted) return;
            if (pagesRes.data) setPages(pagesRes.data);
            if (projectsRes.data) setProjects(projectsRes.data);
            if (componentsRes.data) setComponents(componentsRes.data);
            if (themesRes) {
                setThemes(Array.isArray(themesRes) ? themesRes : (themesRes.data || []));
            }
            if (userRes.data?.user) {
                setCurrentUser(userRes.data.user);
                saveAuthUser(userRes.data.user);
            }
            if (healthRes) setHealth(healthRes);
            setLoading(false);
        }).catch((err) => {
            console.error('Failed to load dashboard data:', err);
            if (isMounted) {
                setError('Could not connect to the backend API. Please make sure the server is running on port 3001.');
                setLoading(false);
            }
        });

        return () => {
            isMounted = false;
        };
    }, []);

    const openProfileModal = () => {
        setProfileName(currentUser?.name || '');
        setProfileImage(currentUser?.profileImage || null);
        setProfileError('');
        setProfileOpen(false);
        setProfileModalOpen(true);
    };

    const handleProfileImageChange = async (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            setProfileError('Choose a PNG, JPEG, or WebP image.');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setProfileError('Profile images must be no larger than 2 MB.');
            return;
        }

        try {
            const imageDataUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => {
                    if (typeof reader.result === 'string') {
                        resolve(reader.result);
                    } else {
                        reject(new Error('Could not read the selected image.'));
                    }
                };
                reader.onerror = () => reject(new Error('Could not read the selected image.'));
                reader.readAsDataURL(file);
            });
            setProfileImage(imageDataUrl);
            setProfileError('');
        } catch (err) {
            setProfileError(err.message || 'Could not read the selected image.');
        }
    };

    const handleProfileSave = async (event) => {
        event.preventDefault();
        const name = profileName.trim();
        if (!name) {
            setProfileError('Please enter your name.');
            return;
        }
        if (name.length > 80) {
            setProfileError('Name must be 80 characters or fewer.');
            return;
        }

        setSavingProfile(true);
        setProfileError('');
        try {
            const response = await authenticatedFetch('/api/auth/me', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, profileImage }),
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || 'Could not update your profile.');
            }
            setCurrentUser(result.data.user);
            saveAuthUser(result.data.user);
            setProfileModalOpen(false);
            showToast('Profile updated successfully.');
        } catch (err) {
            setProfileError(err.message || 'Could not update your profile.');
        } finally {
            setSavingProfile(false);
        }
    };

    const handleSaveIntegrationToken = async (provider, event) => {
        event.preventDefault();
        const token = integrationTokens[provider].trim();
        if (!token) {
            setIntegrationError('Enter a Vercel token first.');
            return;
        }

        setSavingIntegration(provider);
        setIntegrationError('');
        setIntegrationMessage('');
        try {
            const response = await authenticatedFetch(`/api/integrations/credentials/${provider}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token }),
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || `Could not save the ${provider} token.`);
            }
            setIntegrationConnections((current) => ({ ...current, [provider]: result.data }));
            setIntegrationTokens((current) => ({ ...current, [provider]: '' }));
            setIntegrationMessage('Vercel token validated and saved securely.');
        } catch (err) {
            setIntegrationError(err.message || `Could not save the ${provider} token.`);
        } finally {
            setSavingIntegration(null);
        }
    };

    const handleDisconnectIntegration = async (provider) => {
        setSavingIntegration(provider);
        setIntegrationError('');
        setIntegrationMessage('');
        try {
            const response = await authenticatedFetch(`/api/integrations/${provider}`, {
                method: 'DELETE',
            });
            if (!response.ok) {
                const result = await response.json();
                throw new Error(result.error?.message || `Could not remove the ${provider} token.`);
            }
            setIntegrationConnections((current) => ({ ...current, [provider]: null }));
            setIntegrationMessage('Vercel token removed.');
        } catch (err) {
            setIntegrationError(err.message || `Could not remove the ${provider} token.`);
        } finally {
            setSavingIntegration(null);
        }
    };
    // Handle auto-slug creation
    const handleNameChange = (val) => {
        setNewPageName(val);
        const slugified = val
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '');
        setNewPageSlug(slugified);
    };

    // Create Page Handler
    const handleCreatePage = async (e) => {
        e.preventDefault();
        if (!newPageName.trim()) {
            setCreateError('Please enter a page name.');
            return;
        }
        if (!newPageSlug.trim()) {
            setCreateError('Please enter a page slug.');
            return;
        }

        setCreatingPage(true);
        setCreateError('');

        try {
            const storeThemes = useBuilderStore.getState().availableThemes?.length
                ? useBuilderStore.getState().availableThemes
                : themes;
            const storeDefaultId = useBuilderStore.getState().defaultThemeId;
            const defaultTheme = storeThemes.find((t) => t.id === storeDefaultId)
                || storeThemes[0]
                || useBuilderStore.getState().activeTheme;
            const selectedTheme = storeThemes.find((t) => t.id === newPageThemeId);
            const targetTheme = selectedTheme || defaultTheme;

            let themeIdToUse = targetTheme?.id;
            const isPreset = !themeIdToUse ||
                String(themeIdToUse).startsWith('preset-') ||
                Boolean(targetTheme?.isPreset);

            if (isPreset) {
                const persistedTheme = await ensureUserTheme(targetTheme || themeIdToUse);
                themeIdToUse = persistedTheme.id;
            }

            const res = await authenticatedFetch('/api/pages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newPageName.trim(),
                    slug: newPageSlug.trim(),
                    themeId: themeIdToUse,
                    contentJson: { rows: createPageTemplateRows(newPageTemplateId) },
                    status: 'DRAFT',
                }),
            });

            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error?.message || 'Failed to create page');
            }

            setCreateModalOpen(false);
            setNewPageName('');
            setNewPageSlug('');
            setNewPageThemeId('');
            setNewPageTemplateId('');
            showToast(`Page "${json.data.name}" created with theme! Opening builder...`);

            // Apply theme to builder store
            useBuilderStore.getState().selectTheme(themeIdToUse);

            // Refresh list and navigate to builder with newly created page id
            await loadData();
            navigate(`/custom-builder?pageId=${json.data.id}`);
        } catch (err) {
            setCreateError(err.message);
        } finally {
            setCreatingPage(false);
        }
    };

    // Delete confirmation handler
    const confirmDelete = async () => {
        if (!resourceToDelete) return;
        setDeleting(true);
        try {
            const endpoint = deleteResourceType === 'component' ? 'components' : 'pages';
            const res = await authenticatedFetch(`/api/${endpoint}/${resourceToDelete.id}`, {
                method: 'DELETE',
            });
            if (!res.ok && res.status !== 204) {
                const result = await res.json();
                throw new Error(result.error?.message || `Failed to delete ${deleteResourceType}.`);
            }

            if (deleteResourceType === 'component') {
                setComponents((prev) => prev.filter((component) => component.id !== resourceToDelete.id));
            } else {
                setPages((prev) => prev.filter((page) => page.id !== resourceToDelete.id));
            }
            setDeleteModalOpen(false);
            showToast(`${deleteResourceType === 'component' ? 'Component' : 'Page'} "${resourceToDelete.name}" deleted successfully.`);
            setResourceToDelete(null);
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            setDeleting(false);
        }
    };

    // Duplicate Page Handler
    const handleDuplicate = async (page) => {
        try {
            const uniqueSuffix = Math.floor(1000 + Math.random() * 9000);
            const newName = `${page.name} Copy`;
            const newSlug = `${page.slug}-copy-${uniqueSuffix}`;

            const res = await authenticatedFetch('/api/pages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: newName,
                    slug: newSlug,
                    themeId: page.themeId,
                    contentJson: page.contentJson || { rows: [] },
                    status: 'DRAFT',
                }),
            });

            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error?.message || 'Failed to duplicate page');
            }

            showToast(`Page duplicated as "${newName}"`);
            await loadData();
        } catch (err) {
            showToast(err.message, 'error');
        }
    };

    // Open a page in the builder appropriate to its content type.
    const handleOpenPage = async (page) => {
        setOpeningPageId(page.id);
        try {
            let pageRecord = page;
            if (!pageRecord.contentJson) {
                const response = await authenticatedFetch(`/api/pages/${page.id}`);
                const result = await response.json();
                if (!response.ok) {
                    throw new Error(result.error?.message || 'Could not open this page.');
                }
                pageRecord = result.data;
            }
            if (!pageRecord?.id) {
                throw new Error('Could not open this page.');
            }

            if (pageRecord?.themeId) {
                useBuilderStore.getState().selectTheme(pageRecord.themeId);
            }
            navigate(`/custom-builder?pageId=${encodeURIComponent(pageRecord.id)}`);
        } catch (err) {
            showToast(err.message || 'Could not open this page.', 'error');
        } finally {
            setOpeningPageId(null);
        }
    };

    const handlePreviewPage = async (page) => {
        setPreviewingPageId(page.id);
        try {
            const response = await authenticatedFetch(`/api/pages/${page.id}`);
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || 'Could not preview this page.');
            }

            const pageRecord = result.data;
            if (!pageRecord?.id) {
                throw new Error('Could not preview this page.');
            }

            if (isDesignConvertedPage(pageRecord)) {
                navigate('/preview', {
                    state: {
                        pageName: pageRecord.name,
                        generatedJSX: pageRecord.contentJson.jsx,
                    },
                });
            } else {
                setPreviewPage(pageRecord);
            }
        } catch (err) {
            showToast(err.message || 'Could not preview this page.', 'error');
        } finally {
            setPreviewingPageId(null);
        }
    };

    // Change Page Theme Handler
    const handleChangePageTheme = async (page, newThemeId) => {
        if (!newThemeId || newThemeId === page.themeId) return;
        setUpdatingPageThemeId(page.id);
        try {
            const targetTheme = allAvailableThemes.find((t) => t.id === newThemeId);
            let themeIdToUse = newThemeId;

            const isPreset = String(newThemeId).startsWith('preset-') || Boolean(targetTheme?.isPreset);
            if (isPreset) {
                const persistedTheme = await ensureUserTheme(targetTheme || newThemeId);
                themeIdToUse = persistedTheme.id;
            }

            const res = await authenticatedFetch(`/api/pages/${page.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ themeId: themeIdToUse }),
            });
            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error?.message || 'Failed to update page theme');
            }

            const updatedTheme = json.data?.theme || targetTheme;
            setPages((prev) =>
                prev.map((p) =>
                    p.id === page.id
                        ? { ...p, ...json.data, themeId: themeIdToUse, theme: updatedTheme }
                        : p
                )
            );

            // Sync with builder store if active
            const store = useBuilderStore.getState();
            if (store.activeDbPageId === page.id) {
                store.selectTheme(themeIdToUse);
            }

            showToast(`Theme updated to "${targetTheme?.name || 'Selected Theme'}" for "${page.name}"`);
        } catch (err) {
            console.error('Failed to change theme:', err);
            showToast(err.message || 'Failed to change page theme', 'error');
        } finally {
            setUpdatingPageThemeId(null);
        }
    };

    // Toggle Publish / Unpublish Status
    const handleTogglePublish = async (page) => {
        setPublishingPageId(page.id);
        try {
            const newStatus = page.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
            let res;
            if (newStatus === 'PUBLISHED') {
                res = await authenticatedFetch(`/api/pages/${page.id}/publish`, { method: 'POST' });
            } else {
                res = await authenticatedFetch(`/api/pages/${page.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'DRAFT' }),
                });
            }

            const json = await res.json();
            if (!res.ok) {
                throw new Error(json.error?.message || 'Failed to update page status');
            }

            setPages((prev) =>
                prev.map((p) => (p.id === page.id ? { ...p, ...json.data, status: newStatus } : p))
            );
            const store = useBuilderStore.getState();
            if (store.activeDbPageId === page.id) {
                store.setPageMeta({ status: newStatus });
            }
            showToast(`Page "${page.name}" is now ${newStatus === 'PUBLISHED' ? 'Published' : 'Unpublished'}`);
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            setPublishingPageId(null);
        }
    };

    // Open Published Page
    const handleViewAsPublished = (page) => {
        if (page.status !== 'PUBLISHED') {
            showToast(`"${page.name}" is currently Unpublished. Please publish it first to open the page.`, 'error');
            return;
        }
        const pagePath = page.project?.slug
            ? `/${page.project.slug}/${page.slug.replace(/^\/+/, '')}`
            : `/${page.slug.replace(/^\/+/, '')}`;
        window.open(pagePath, '_blank', 'noopener,noreferrer');
    };

    const openMovePageModal = (page) => {
        setPageToMove(page);
        setMoveProjectId(page.projectId || '');
        setMoveError('');
    };

    const handleMovePage = async (event) => {
        event.preventDefault();
        if (!pageToMove || (pageToMove.projectId || '') === moveProjectId) return;

        setMovingPage(true);
        setMoveError('');
        try {
            const response = await authenticatedFetch(`/api/pages/${encodeURIComponent(pageToMove.id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ projectId: moveProjectId || null }),
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error?.message || 'Could not move this page.');
            }

            const destination = projects.find((project) => project.id === moveProjectId);
            setPages((current) => current.map((page) => page.id === pageToMove.id
                ? { ...page, ...result.data, project: destination
                    ? { id: destination.id, name: destination.name, slug: destination.slug }
                    : null }
                : page));
            setProjects((current) => current.map((project) => {
                const count = project._count?.pages || 0;
                if (project.id === pageToMove.projectId) {
                    return { ...project, _count: { ...project._count, pages: Math.max(0, count - 1) } };
                }
                if (project.id === moveProjectId) {
                    return { ...project, _count: { ...project._count, pages: count + 1 } };
                }
                return project;
            }));
            showToast(moveProjectId
                ? `"${pageToMove.name}" moved to ${destination?.name || 'the selected project'}.`
                : `"${pageToMove.name}" moved out of its project.`);
            setPageToMove(null);
        } catch (moveRequestError) {
            setMoveError(moveRequestError.message || 'Could not move this page.');
        } finally {
            setMovingPage(false);
        }
    };

    // Filtered pages for table/cards
    const filteredPages = useMemo(() => {
        return pages.filter((page) => {
            const matchesSearch =
                page.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                page.slug.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesStatus =
                statusFilter === 'ALL' ? true : page.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [pages, searchQuery, statusFilter]);

    // Quick stats
    const publishedCount = pages.filter((p) => p.status === 'PUBLISHED').length;
    const draftCount = pages.filter((p) => p.status === 'DRAFT').length;

    const renderPagesTable = (pagesList) => (
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        <th className="py-3 px-6">Page</th>
                        <th className="py-3 px-6">Route Slug</th>
                        <th className="py-3 px-6">Theme</th>
                        <th className="py-3 px-6">Status</th>
                        <th className="py-3 px-6">Last Updated</th>
                        <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                    {pagesList.map((page) => {
                        const isDesignConversion = isDesignConvertedPage(page);
                        const pageTheme = getPageTheme(page);
                        const themeColors = pageTheme?.configJson?.colors || {};
                        const isUpdating = updatingPageThemeId === page.id;

                        return (
                            <tr
                                key={page.id}
                                className="hover:bg-slate-50/70 transition-colors group"
                            >
                                <td className="py-4 px-6 font-semibold text-slate-800">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                            <FileText size={15} />
                                        </div>
                                        <span className="truncate max-w-[200px]">{page.name}</span>
                                    </div>
                                    {isDesignConversion && (
                                        <p className="ml-10 mt-1 max-w-xs text-[11px] font-normal leading-4 text-violet-700">
                                            Generated JSX is editable in the Page Builder's JSX editor.
                                        </p>
                                    )}
                                </td>

                                <td className="py-4 px-6 font-mono text-slate-500 text-[11px]">
                                    {page.project?.slug
                                        ? `/${page.project.slug}/${page.slug}`
                                        : `/${page.slug}`}
                                </td>

                                <td className="py-4 px-6 text-slate-600">
                                    <div
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs transition-all shadow-2xs ${isUpdating
                                            ? 'border-blue-300 bg-blue-50/50'
                                            : 'border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50'
                                            }`}
                                        title={`Current Theme: ${pageTheme?.name || 'Default Theme'}. Click to change.`}
                                    >
                                        <div className="flex items-center -space-x-1 shrink-0">
                                            <span
                                                className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs shrink-0"
                                                style={{ backgroundColor: themeColors.primary || '#3b82f6' }}
                                            />
                                            <span
                                                className="w-2.5 h-2.5 rounded-full border border-white shadow-2xs shrink-0"
                                                style={{ backgroundColor: themeColors.secondary || '#8b5cf6' }}
                                            />
                                        </div>
                                        <Palette size={12} className="text-violet-500 shrink-0" />
                                        <select
                                            value={page.themeId || pageTheme?.id || ''}
                                            onChange={(e) => handleChangePageTheme(page, e.target.value)}
                                            disabled={isUpdating}
                                            aria-label={`Change theme for page ${page.name}`}
                                            className="bg-transparent text-[11px] font-medium text-slate-700 focus:outline-none cursor-pointer pr-4 appearance-none disabled:opacity-60 max-w-[130px] truncate"
                                            style={{
                                                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E")`,
                                                backgroundRepeat: 'no-repeat',
                                                backgroundPosition: 'right center',
                                            }}
                                        >
                                            {allAvailableThemes.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.name} {t.isPreset ? '(Preset)' : ''}
                                                </option>
                                            ))}
                                        </select>
                                        {isUpdating && (
                                            <RefreshCw size={11} className="animate-spin text-blue-600 shrink-0" />
                                        )}
                                    </div>
                                </td>

                                <td className="py-4 px-6">
                                    <button
                                        type="button"
                                        onClick={() => handleTogglePublish(page)}
                                        disabled={publishingPageId === page.id}
                                        title={page.status === 'PUBLISHED' ? 'Click to Unpublish' : 'Click to Publish'}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50 ${page.status === 'PUBLISHED'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                            : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                                            }`}
                                    >
                                        <span
                                            className={`w-1.5 h-1.5 rounded-full ${page.status === 'PUBLISHED'
                                                ? 'bg-emerald-500'
                                                : 'bg-amber-500'
                                                }`}
                                        />
                                        {page.status === 'PUBLISHED' ? 'Published' : 'Unpublished'}
                                    </button>
                                </td>

                                <td className="py-4 px-6 text-slate-400 text-[11px] whitespace-nowrap">
                                    {new Date(page.updatedAt || page.createdAt).toLocaleString(
                                        undefined,
                                        {
                                            month: 'short',
                                            day: 'numeric',
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        }
                                    )}
                                </td>

                                <td className="py-4 px-6 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => handleViewAsPublished(page)}
                                            disabled={publishingPageId === page.id}
                                            title={page.status === 'PUBLISHED'
                                                ? `Open published page at ${page.project?.slug ? `/${page.project.slug}/` : '/'}${page.slug}`
                                                : 'Publish this page first to open it'}
                                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50 ${
                                                page.status === 'PUBLISHED'
                                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                                                    : 'bg-slate-50 hover:bg-slate-100 text-slate-400 border border-slate-200'
                                            }`}
                                        >
                                            <Globe size={13} />
                                            <span>Open Page</span>
                                        </button>

                                            {(projects.length > 0 || page.projectId) && (
                                                <button
                                                    type="button"
                                                    onClick={() => openMovePageModal(page)}
                                                    title={page.project?.name
                                                        ? `Move "${page.name}" to another project or back to standalone pages`
                                                        : `Move "${page.name}" into a project`}
                                                    aria-label={`Move ${page.name} to a project`}
                                                    className="p-1.5 rounded-lg text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 border border-transparent hover:border-indigo-200 transition-colors"
                                                >
                                                    <FolderInput size={14} />
                                                </button>
                                            )}

                                        <button
                                            type="button"
                                            onClick={() => handlePreviewPage(page)}
                                            disabled={previewingPageId === page.id}
                                            title={`Preview ${page.name}`}
                                            aria-label={`Preview ${page.name}`}
                                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-50 border border-violet-200 transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                                        >
                                            <Eye size={13} />
                                            <span>{previewingPageId === page.id ? 'Previewing...' : 'Preview'}</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleOpenPage(page)}
                                            disabled={openingPageId === page.id}
                                            title={openingPageId === page.id ? 'Opening page...' : `Open ${page.name} in Builder`}
                                            aria-label={`Open ${page.name} in Builder`}
                                            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-blue-600 hover:bg-blue-50 border border-blue-200 transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-wait"
                                        >
                                            <Edit3 size={13} />
                                            <span>{openingPageId === page.id ? 'Opening...' : 'Open in Builder'}</span>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDuplicate(page)}
                                            title="Duplicate Page"
                                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors"
                                        >
                                            <Copy size={14} />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setResourceToDelete(page);
                                                setDeleteResourceType('page');
                                                setDeleteModalOpen(true);
                                            }}
                                            title="Delete Page"
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );

    return (
        <div className="flex h-screen w-screen overflow-hidden bg-slate-50 font-sans text-slate-800">
            {/* Toast Alert */}
            {toast && (
                <div
                    className={`fixed bottom-5 left-8 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl text-sm font-medium transition-all duration-300 animate-in fade-in slide-in-from-bottom-4 ${toast.type === 'error'
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 text-white'
                        }`}
                >
                    {toast.type === 'error' ? (
                        <AlertCircle size={18} />
                    ) : (
                        <CheckCircle2 size={18} />
                    )}
                    <span>{toast.message}</span>
                    <button
                        onClick={() => setToast(null)}
                        className="ml-2 text-white/80 hover:text-white"
                    >
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* Main Content Area (Spacious & Responsive) */}
            <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
                {/* Top Header with Breadcrumb and User Profile Section */}
                <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/')}
                            className="text-xs text-slate-400 hover:text-blue-600 flex items-center gap-1 font-medium transition-colors"
                        >
                            Compify
                        </button>
                        <span className="text-slate-300">/</span>
                        <span className="text-sm font-semibold capitalize text-slate-800">
                            {activeTab}
                        </span>
                    </div>

                    {/* User Profile Section (Top-Right) */}
                    <div className="relative" ref={profileRef}>
                        <button
                            onClick={() => setProfileOpen((o) => !o)}
                            className="flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-full hover:bg-slate-100 border border-slate-200/80 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                            aria-label="User account menu"
                        >
                            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs overflow-hidden">
                                {currentUser?.profileImage ? (
                                    <img src={currentUser.profileImage} alt="" className="w-full h-full object-cover" />
                                ) : (
                                    <User size={15} />
                                )}
                            </div>
                            <span className="text-xs font-medium text-slate-700 hidden sm:inline">
                                {profileDisplayName}
                            </span>
                            <ChevronDown
                                size={14}
                                className={`text-slate-400 transition-transform duration-150 ${profileOpen ? 'rotate-180' : ''
                                    }`}
                            />
                        </button>

                        {/* User Profile Dropdown Menu */}
                        {profileOpen && (
                            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                                <div className="px-4 py-2 border-b border-slate-100">
                                    <p className="text-xs font-semibold text-slate-800">
                                        {profileDisplayName}
                                    </p>
                                    <p className="text-[11px] text-slate-400">{currentUser?.email}</p>
                                </div>

                                <div className="py-1">
                                    <button
                                        onClick={() => {
                                            openProfileModal();
                                        }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                    >
                                        <User size={15} className="text-slate-400" />
                                        <span>My Profile</span>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setProfileOpen(false);
                                            showToast('Account Settings modal (placeholder)');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                    >
                                        <Sliders size={15} className="text-slate-400" />
                                        <span>Account Settings</span>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setProfileOpen(false);
                                            showToast('Preferences modal (placeholder)');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                    >
                                        <Sparkles size={15} className="text-slate-400" />
                                        <span>Preferences</span>
                                    </button>

                                    <button
                                        onClick={() => {
                                            setProfileOpen(false);
                                            showToast('Help & Support opened (placeholder)');
                                        }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                    >
                                        <HelpCircle size={15} className="text-slate-400" />
                                        <span>Help & Support</span>
                                    </button>
                                </div>

                                <div className="border-t border-slate-100 pt-1 mt-1">
                                    <button
                                        onClick={() => {
                                            setProfileOpen(false);
                                            clearAuthSession();
                                            navigate('/login', { replace: true });
                                        }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                                    >
                                        <LogOut size={15} className="text-rose-500" />
                                        <span>Logout</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </header>

                {/* Content Body */}
                <div className="p-6 sm:p-8 max-w-7xl mx-auto w-full flex-1">
                    {error && (
                        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-3">
                            <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
                            <div className="text-xs">
                                <p className="font-semibold">{error}</p>
                                <p className="mt-1 text-amber-700">
                                    You can still browse the interface, and pages created will attempt to save once the backend is reachable.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* ========================================================================= */}
                    {/* TAB 1: DASHBOARD OVERVIEW                                                 */}
                    {/* ========================================================================= */}
                    {activeTab === 'projects' && <Projects embedded />}

                    {activeTab === 'dashboard' && (
                        <div className="space-y-8 animate-in fade-in duration-200">
                            {/* Welcome Banner */}
                            <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 rounded-2xl p-6 sm:p-8 text-white shadow-lg relative overflow-hidden">
                                <div className="relative z-10 max-w-2xl">
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-medium tracking-wide mb-3">
                                        <Activity size={12} />
                                        <span>SYSTEM DASHBOARD</span>
                                    </div>
                                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                                        Welcome to Compify Dashboard
                                    </h1>
                                    <p className="mt-2 text-blue-100 text-sm leading-relaxed">
                                        Centralized hub to manage your website pages, design themes, media assets, and configuration. Create and customize live React components with our drag-and-drop builder.
                                    </p>
                                    <div className="mt-6 flex flex-wrap gap-3">
                                        <button
                                            onClick={() => setCreateModalOpen(true)}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-blue-700 font-semibold text-xs shadow-sm hover:bg-blue-50 transition-all hover:scale-[1.02]"
                                        >
                                            <Plus size={15} />
                                            <span>Create Page</span>
                                        </button>
                                        <button
                                            onClick={() => navigate('/projects')}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/20 transition-all hover:scale-[1.02]"
                                        >
                                            <FolderKanban size={15} />
                                            <span>Manage Projects</span>
                                        </button>
                                        <button
                                            onClick={() => {
                                                useBuilderStore.getState().newComponent();
                                                navigate('/custom-builder');
                                            }}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs border border-white/20 transition-all hover:scale-[1.02]"
                                        >
                                            <Code2 size={15} />
                                            <span>Create Component</span>
                                        </button>
                                        <button
                                            onClick={() => setActiveTab('pages')}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700/60 hover:bg-blue-700 text-white font-medium text-xs border border-white/20 transition-all"
                                        >
                                            <FileText size={15} />
                                            <span>View Pages</span>
                                        </button>
                                        <button
                                            onClick={() => navigate('/custom-builder')}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition-all"
                                        >
                                            <Code2 size={15} />
                                            <span>Open Free Builder</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Stats Overview Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-slate-400">Total Pages</p>
                                        <p className="text-2xl font-bold text-slate-800 mt-1">
                                            {loading ? '...' : pages.length}
                                        </p>
                                        <p className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                                            <CheckCircle2 size={11} /> Database synced
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                        <FileText size={22} />
                                    </div>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-slate-400">Published Pages</p>
                                        <p className="text-2xl font-bold text-slate-800 mt-1">
                                            {loading ? '...' : publishedCount}
                                        </p>
                                        <p className="text-[11px] text-slate-400 mt-1">Live in project</p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                        <Globe size={22} />
                                    </div>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-slate-400">Unpublished Pages</p>
                                        <p className="text-2xl font-bold text-slate-800 mt-1">
                                            {loading ? '...' : draftCount}
                                        </p>
                                        <p className="text-[11px] text-slate-400 mt-1">In progress</p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                                        <Edit3 size={22} />
                                    </div>
                                </div>

                                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
                                    <div>
                                        <p className="text-xs font-medium text-slate-400">Active Themes</p>
                                        <p className="text-2xl font-bold text-slate-800 mt-1">
                                            {loading ? '...' : themes.length}
                                        </p>
                                        <p className="text-[11px] text-blue-600 font-medium mt-1">
                                            Available in database
                                        </p>
                                    </div>
                                    <div className="w-12 h-12 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                                        <Palette size={22} />
                                    </div>
                                </div>
                            </div>

                            {/* Recently Created / Updated Pages */}
                            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                                <div className="p-5 sm:px-6 border-b border-slate-100 flex items-center justify-between">
                                    <div>
                                        <h3 className="text-sm font-semibold text-slate-800">
                                            Recently Created or Updated Pages
                                        </h3>
                                        <p className="text-xs text-slate-400 mt-0.5">
                                            Pages saved in your PostgreSQL database
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => setActiveTab('pages')}
                                        className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                                    >
                                        View All ({pages.length})
                                    </button>
                                </div>

                                {loading ? (
                                    <div className="py-12 flex flex-col items-center justify-center text-slate-400 text-xs">
                                        <RefreshCw className="animate-spin mb-2" size={18} />
                                        <span>Loading database records...</span>
                                    </div>
                                ) : pages.length === 0 ? (
                                    <div className="py-12 px-4 flex flex-col items-center justify-center text-center">
                                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                                            <FileText size={20} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-700">No pages created yet</p>
                                        <p className="text-xs text-slate-400 max-w-sm mt-1">
                                            Click below to create your first page and start dragging components.
                                        </p>
                                        <button
                                            onClick={() => setCreateModalOpen(true)}
                                            className="mt-4 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs flex items-center gap-1.5 shadow-sm transition-all"
                                        >
                                            <Plus size={14} />
                                            <span>Create Page</span>
                                        </button>
                                    </div>
                                ) : (
                                    renderPagesTable(pages.slice(0, 5))
                                )}
                            </div>

                            {/* Saved Custom Components */}
                            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                                <div className="p-5 sm:px-6 border-b border-slate-100 flex items-center justify-between">
                                    <div>
                                        <h3 className="text-sm font-semibold text-slate-800">
                                            Saved Custom Components
                                        </h3>
                                        <p className="text-xs text-slate-400 mt-0.5">
                                            Reusable components saved from the builder
                                        </p>
                                    </div>
                                    <span className="text-xs font-medium text-slate-400">
                                        {components.length} saved
                                    </span>
                                </div>

                                {loading ? (
                                    <div className="py-10 flex flex-col items-center justify-center text-slate-400 text-xs">
                                        <RefreshCw className="animate-spin mb-2" size={18} />
                                        <span>Loading saved components...</span>
                                    </div>
                                ) : components.length === 0 ? (
                                    <div className="py-10 px-4 flex flex-col items-center justify-center text-center">
                                        <div className="w-11 h-11 rounded-full bg-violet-50 flex items-center justify-center text-violet-500 mb-3">
                                            <Code2 size={19} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-700">No custom components saved yet</p>
                                        <p className="text-xs text-slate-400 mt-1">
                                            Create a component and save it to reuse it across your pages.
                                        </p>
                                        <button
                                            onClick={handleCreateComponent}
                                            className="mt-4 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-medium text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                                        >
                                            <Plus size={14} />
                                            <span>Create Component</span>
                                        </button>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100">
                                        {components.slice(0, 5).map((component) => (
                                            <div
                                                key={component.id}
                                                className="px-6 py-4 flex items-center justify-between hover:bg-slate-50/70 transition-colors"
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-9 h-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                                                        <Code2 size={16} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-semibold text-slate-800 truncate">
                                                            {component.name}
                                                        </p>
                                                        {isDesignConvertedComponent(component) && (
                                                            <p className="text-[10px] font-medium text-violet-600 mt-0.5">
                                                                This component was built using design conversion and is managed through JSX.
                                                            </p>
                                                        )}
                                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                                            Updated {new Date(component.updatedAt || component.createdAt).toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleViewComponentDesign(component.id)}
                                                        disabled={openingDesignComponentId !== null}
                                                        title={`View the design code for ${component.name}`}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 transition-colors disabled:opacity-50"
                                                    >
                                                        <Code2 size={13} />
                                                        <span>{openingDesignComponentId === component.id ? 'Opening...' : 'Design view'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPreviewComponentId(component.id)}
                                                        disabled={openingDesignComponentId !== null}
                                                        title={`Preview component ${component.name}`}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-violet-700 hover:bg-violet-50 border border-violet-200 transition-colors disabled:opacity-50"
                                                    >
                                                        <Eye size={13} />
                                                        <span>Preview</span>
                                                    </button>
                                                    <button
                                                        onClick={() => handleOpenComponent(component.id)}
                                                        disabled={openingComponentId !== null}
                                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-violet-600 hover:bg-violet-50 border border-violet-200 transition-colors disabled:opacity-50"
                                                    >
                                                        <Edit3 size={13} />
                                                        <span>{openingComponentId === component.id ? 'Opening...' : 'Edit in Builder'}</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setResourceToDelete(component);
                                                            setDeleteResourceType('component');
                                                            setDeleteModalOpen(true);
                                                        }}
                                                        title={`Delete component ${component.name}`}
                                                        aria-label={`Delete component ${component.name}`}
                                                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Quick Navigation Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div
                                    onClick={() => setActiveTab('themes')}
                                    className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-md cursor-pointer transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                                        <Palette size={20} />
                                    </div>
                                    <h4 className="text-sm font-semibold text-slate-800">
                                        Design Themes
                                    </h4>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Manage colors, typography, buttons, and responsive breakpoints ({themes.length} available).
                                    </p>
                                </div>

                                <div
                                    onClick={() => setActiveTab('media')}
                                    className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-md cursor-pointer transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                                        <ImageIcon size={20} />
                                    </div>
                                    <h4 className="text-sm font-semibold text-slate-800">
                                        Media Assets
                                    </h4>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Manage project images, SVGs, logos, and graphic assets for your page layouts.
                                    </p>
                                </div>

                                <div
                                    onClick={() => setActiveTab('settings')}
                                    className="p-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-md cursor-pointer transition-all group"
                                >
                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                                        <Settings size={20} />
                                    </div>
                                    <h4 className="text-sm font-semibold text-slate-800">
                                        Global Settings
                                    </h4>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Check backend connection ({health.status === 'ok' ? 'Connected' : 'Offline'}), database status, and export configurations.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ========================================================================= */}
                    {/* TAB 2: PAGES MANAGEMENT VIEW                                              */}
                    {/* ========================================================================= */}
                    {activeTab === 'pages' && (
                        <div className="space-y-6 animate-in fade-in duration-200">
                            {/* Top Controls */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div>
                                    <h1 className="text-2xl font-bold text-slate-800">Pages</h1>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Manage database-backed pages, edit in the component builder, and publish.
                                    </p>
                                </div>

                                <button
                                    onClick={() => setCreateModalOpen(true)}
                                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition-all hover:scale-[1.02] shrink-0"
                                >
                                    <Plus size={15} />
                                    <span>Create Page</span>
                                </button>
                            </div>

                            {/* Search & Filter Bar */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
                                <div className="relative flex-1">
                                    <Search
                                        size={15}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search pages by name or slug..."
                                        className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                    />
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-xs text-slate-400 font-medium">Status:</span>
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                    >
                                        <option value="ALL">All ({pages.length})</option>
                                        <option value="PUBLISHED">Published ({publishedCount})</option>
                                        <option value="DRAFT">Unpublished ({draftCount})</option>
                                    </select>

                                    <button
                                        onClick={handleRefresh}
                                        title="Reload from database"
                                        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl border border-slate-200 transition-colors"
                                    >
                                        <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                                    </button>
                                </div>
                            </div>

                            {/* Pages Content List / Empty State */}
                            {loading ? (
                                <div className="bg-white rounded-2xl border border-slate-200/80 p-16 flex flex-col items-center justify-center text-slate-400">
                                    <RefreshCw className="animate-spin mb-3 text-blue-600" size={24} />
                                    <p className="text-xs font-medium">Loading pages from database...</p>
                                </div>
                            ) : filteredPages.length === 0 ? (
                                <div className="bg-white rounded-2xl border border-slate-200/80 p-16 flex flex-col items-center justify-center text-center shadow-xs">
                                    <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                                        <FileText size={28} />
                                    </div>
                                    <h3 className="text-base font-semibold text-slate-800">
                                        {searchQuery || statusFilter !== 'ALL'
                                            ? 'No matching pages found'
                                            : 'No pages created yet'}
                                    </h3>
                                    <p className="text-xs text-slate-500 max-w-sm mt-1 mb-6">
                                        {searchQuery || statusFilter !== 'ALL'
                                            ? 'Try adjusting your search query or status filter.'
                                            : 'Create a new page document to start building with the drag-and-drop Component Builder.'}
                                    </p>
                                    <button
                                        onClick={() => setCreateModalOpen(true)}
                                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md transition-all hover:scale-[1.02]"
                                    >
                                        <Plus size={15} />
                                        <span>Create Page</span>
                                    </button>
                                </div>
                            ) : (
                                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
                                    {renderPagesTable(filteredPages)}
                                </div>
                            )}
                        </div>
                    )}

                    {/* ========================================================================= */}
                    {/* TAB 3: THEMES VIEW                                                        */}
                    {/* ========================================================================= */}
                    {activeTab === "themes" && (
                        <ConfigurationAndThemes themes={themes} onRefresh={loadData} />
                    )}

                    {/* ========================================================================= */}
                    {/* TAB 4: MEDIA VIEW                                                         */}
                    {/* ========================================================================= */}
                    {activeTab === 'media' && (
                        <MediaAssets />
                    )}

                    {/* ========================================================================= */}
                    {/* TAB 5: SETTINGS VIEW                                                      */}
                    {/* ========================================================================= */}
                    {activeTab === 'settings' && (
                        <div className="space-y-6 animate-in fade-in duration-200">
                            <div>
                                <h1 className="text-2xl font-bold text-slate-800">Settings</h1>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Global application parameters, database connection, and API status.
                                </p>
                            </div>

                            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6">
                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="max-w-2xl">
                                        <h2 className="text-sm font-semibold text-slate-800">AI features</h2>
                                        <p className="mt-1 text-xs text-slate-500">
                                            Turn this off to use the manual builder only. Your existing pages and components remain available.
                                        </p>
                                    </div>
                                    <label className="inline-flex cursor-pointer items-center gap-3 self-start sm:self-auto">
                                        <span className="text-sm font-medium text-slate-700">
                                            {aiEnabled ? 'AI mode' : 'Manual only'}
                                        </span>
                                        <input
                                            type="checkbox"
                                            role="switch"
                                            aria-label="Enable AI features"
                                            checked={aiEnabled}
                                            disabled={aiModeLoading || aiModeSaving}
                                            onChange={handleAiModeChange}
                                            className="h-5 w-5 accent-blue-600 disabled:cursor-wait"
                                        />
                                    </label>
                                </div>
                                {(aiModeLoadError || aiModeSaveError) && (
                                    <p role="alert" className="mt-3 text-xs text-rose-600">
                                        {aiModeSaveError || `Could not verify the saved setting: ${aiModeLoadError}`}
                                    </p>
                                )}
                                {aiModeMessage && !aiModeSaveError && (
                                    <p role="status" className="mt-3 text-xs text-emerald-700">
                                        {aiModeMessage}
                                    </p>
                                )}
                            </section>

                            <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-5">
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-800">Publishing credentials</h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Add a Vercel token here. It is validated, encrypted on the server, and never shown again.
                                    </p>
                                </div>
                                {integrationError && <p role="alert" className="text-xs text-rose-600">{integrationError}</p>}
                                {integrationMessage && <p role="status" className="text-xs text-emerald-700">{integrationMessage}</p>}
                                <div className="grid grid-cols-1 gap-5">
                                    {[
                                        { provider: 'vercel', label: 'Vercel', hint: 'Needs permission to create projects and deployments. Builder files are uploaded directly to Vercel.' },
                                    ].map(({ provider, label, hint }) => (
                                        <form
                                            key={provider}
                                            onSubmit={(event) => handleSaveIntegrationToken(provider, event)}
                                            className="rounded-xl border border-slate-200 p-4 space-y-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="text-sm font-semibold text-slate-800">{label}</h3>
                                                {integrationConnections[provider] ? (
                                                    <span className="text-xs text-emerald-700">
                                                        Connected as {integrationConnections[provider].accountName}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs text-slate-500">
                                                        {integrationLoading ? 'Checking...' : 'Not connected'}
                                                    </span>
                                                )}
                                            </div>
                                            <label htmlFor={`${provider}-credential`} className="block text-xs font-medium text-slate-600">
                                                {label} personal access token
                                            </label>
                                            <input
                                                id={`${provider}-credential`}
                                                type="password"
                                                autoComplete="new-password"
                                                value={integrationTokens[provider]}
                                                onChange={(event) => setIntegrationTokens((current) => ({
                                                    ...current,
                                                    [provider]: event.target.value,
                                                }))}
                                                placeholder={integrationConnections[provider] ? 'Enter a new token to replace the saved one' : `Paste ${label} token`}
                                                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                            <p className="text-[11px] text-slate-500">{hint}</p>
                                            <div className="flex gap-2">
                                                <button
                                                    type="submit"
                                                    disabled={savingIntegration !== null || !integrationTokens[provider].trim()}
                                                    className="px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg"
                                                >
                                                    {savingIntegration === provider ? 'Validating...' : integrationConnections[provider] ? 'Replace token' : 'Save token'}
                                                </button>
                                                {integrationConnections[provider] && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDisconnectIntegration(provider)}
                                                        disabled={savingIntegration !== null}
                                                        className="px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-50 rounded-lg"
                                                    >
                                                        Remove token
                                                    </button>
                                                )}
                                            </div>
                                        </form>
                                    ))}
                                </div>
                            </section>

                            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs divide-y divide-slate-100">
                                {/* System Status */}
                                <div className="p-6">
                                    <h3 className="text-sm font-semibold text-slate-800 mb-4 flex items-center gap-2">
                                        <Database size={16} className="text-blue-600" />
                                        <span>Database & Backend Connection</span>
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                                            <p className="text-[11px] text-slate-400">API Health</p>
                                            <p className="text-sm font-bold text-slate-800 mt-1 flex items-center gap-1.5">
                                                <span
                                                    className={`w-2 h-2 rounded-full ${health.status === 'ok' ? 'bg-emerald-500' : 'bg-rose-500'
                                                        }`}
                                                />
                                                {health.status === 'ok' ? 'Online' : 'Unavailable'}
                                            </p>
                                        </div>

                                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                                            <p className="text-[11px] text-slate-400">Database Engine</p>
                                            <p className="text-sm font-bold text-slate-800 mt-1 flex items-center gap-1.5">
                                                <span
                                                    className={`w-2 h-2 rounded-full ${health.database === 'connected' ? 'bg-emerald-500' : 'bg-rose-500'
                                                        }`}
                                                />
                                                PostgreSQL (Prisma)
                                            </p>
                                        </div>

                                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/70">
                                            <p className="text-[11px] text-slate-400">Server Endpoint</p>
                                            <p className="text-sm font-mono text-slate-800 mt-1 truncate">
                                                {getApiUrl('')}
                                            </p>
                                        </div>

                                        <a
                                            href={getApiUrl('/api/docs/')}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="p-4 rounded-xl bg-blue-50/70 border border-blue-200/80 hover:bg-blue-100/60 transition-colors block group"
                                        >
                                            <p className="text-[11px] text-blue-600 font-medium">API Documentation</p>
                                            <p className="text-sm font-bold text-slate-800 mt-1 flex items-center justify-between">
                                                <span>Swagger UI</span>
                                                <Globe size={14} className="text-blue-500 group-hover:scale-110 transition-transform" />
                                            </p>
                                        </a>
                                    </div>
                                </div>

                                {/* General Configuration */}
                                <div className="p-6">
                                    <h3 className="text-sm font-semibold text-slate-800 mb-3">
                                        Project Defaults
                                    </h3>
                                    <div className="space-y-4 max-w-xl text-xs">
                                        <div>
                                            <label className="block text-slate-500 font-medium mb-1">
                                                Application Name
                                            </label>
                                            <input
                                                type="text"
                                                defaultValue="React Component Builder"
                                                disabled
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-slate-500 font-medium mb-1">
                                                Default Font Family
                                            </label>
                                            <input
                                                type="text"
                                                defaultValue="'Inter', system-ui, sans-serif"
                                                disabled
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>

            {/* ========================================================================= */}
            {/* RIGHT-HAND DARK GLOBAL NAVIGATION PANEL                                   */}
            {/* ========================================================================= */}
            <aside className="w-64 sm:w-72 bg-[#0f172a] border-l border-slate-800/80 flex flex-col justify-between shrink-0 shadow-2xl z-40">
                <div>
                    {/* Header Brand */}
                    <div className="h-16 px-6 border-b border-slate-800/80 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white shadow-xs">
                                <Code2 size={16} />
                            </div>
                            <div>
                                <span className="font-bold text-sm text-white tracking-tight">Compify</span>
                                <span className="block text-[9px] font-medium text-slate-400 tracking-wider uppercase">
                                    Workspace
                                </span>
                            </div>
                        </div>
                        <button
                            onClick={() => navigate('/')}
                            title="Return to Home"
                            className="text-[11px] text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800/60 transition-colors"
                        >
                            Home
                        </button>
                    </div>

                    {/* Navigation Items (Dashboard, Pages, Themes, Media, Settings) */}
                    <div className="p-4 space-y-1.5">
                        <p className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-2">
                            Navigation
                        </p>

                        {/* 1. Dashboard */}
                        <button
                            onClick={() => setActiveTab('dashboard')}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'dashboard'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <LayoutDashboard size={16} />
                                <span>Dashboard</span>
                            </div>
                        </button>

                        {/* 2. Pages */}
                        <button
                            onClick={() => setActiveTab('pages')}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'pages'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <FileText size={16} />
                                <span>Pages</span>
                            </div>
                            <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${activeTab === 'pages'
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-800 text-slate-400'
                                    }`}
                            >
                                {pages.length}
                            </span>
                        </button>

                        <button
                            onClick={() => {
                                setActiveTab('projects');
                                navigate('/projects');
                            }}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'projects'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <FolderKanban size={16} />
                                <span>Projects</span>
                            </div>
                        </button>

                        {/* 3. Themes */}
                        <button
                            onClick={() => setActiveTab('themes')}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'themes'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <Palette size={16} />
                                <span>Themes</span>
                            </div>
                            <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${activeTab === 'themes'
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-800 text-slate-400'
                                    }`}
                            >
                                {themes.length}
                            </span>
                        </button>

                        {/* 4. Media */}
                        <button
                            onClick={() => setActiveTab('media')}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'media'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <ImageIcon size={16} />
                                <span>Media</span>
                            </div>
                        </button>

                        {/* 5. Settings */}
                        <button
                            onClick={() => setActiveTab('settings')}
                            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all ${activeTab === 'settings'
                                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                                : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                                }`}
                        >
                            <div className="flex items-center gap-3">
                                <Settings size={16} />
                                <span>Settings</span>
                            </div>
                            <span
                                className={`w-2 h-2 rounded-full ${health.status === 'ok' ? 'bg-emerald-400' : 'bg-rose-400'
                                    }`}
                            />
                        </button>
                    </div>
                </div>

                {/* Bottom Panel Actions & Info */}
                <div className="p-4 border-t border-slate-800/80 space-y-3">
                    {/* <button
            onClick={() => setCreateModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-md transition-all"
          >
            <Plus size={15} />
            <span>Create Page</span>
          </button> */}

                    <div className="bg-slate-800/40 rounded-xl p-3 border border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="flex items-center gap-1.5">
                            <span
                                className={`w-2 h-2 rounded-full ${health.database === 'connected' ? 'bg-emerald-400' : 'bg-amber-400'
                                    }`}
                            />
                            Database: {health.database}
                        </span>
                        <button
                            onClick={handleRefresh}
                            title="Refresh"
                            className="hover:text-white transition-colors"
                        >
                            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                        </button>
                    </div>
                </div>
            </aside>

            {/* ========================================================================= */}
            {/* MODAL: CREATE NEW PAGE                                                    */}
            {/* ========================================================================= */}
            {createModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <FileText size={16} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-sm text-slate-800">Create New Page</h3>
                                    <p className="text-[11px] text-slate-400">
                                        Saves record in PostgreSQL and opens Component Builder
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setCreateModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleCreatePage} className="p-6 space-y-4">
                            {createError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                                    <AlertCircle size={15} className="shrink-0" />
                                    <span>{createError}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                    Page Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={newPageName}
                                    onChange={(e) => handleNameChange(e.target.value)}
                                    placeholder="e.g. Services, About Us, Landing Page"
                                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                    URL Route Slug *
                                </label>
                                <div className="flex items-center rounded-xl border border-slate-300 overflow-hidden bg-slate-50 focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500">
                                    <span className="px-3 py-2 text-xs text-slate-400 font-mono bg-slate-100/70 border-r border-slate-200">
                                        /
                                    </span>
                                    <input
                                        type="text"
                                        required
                                        value={newPageSlug}
                                        onChange={(e) => setNewPageSlug(e.target.value)}
                                        placeholder="services"
                                        className="flex-1 px-3 py-2 text-xs bg-white font-mono focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                    Assign Theme (Default Theme applied)
                                </label>
                                <select
                                    value={newPageThemeId || useBuilderStore.getState().defaultThemeId || allAvailableThemes[0]?.id || ''}
                                    onChange={(e) => setNewPageThemeId(e.target.value)}
                                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                >
                                    {allAvailableThemes.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name} {t.id === (useBuilderStore.getState().defaultThemeId || allAvailableThemes[0]?.id) ? '(Default)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">
                                    Select Template (Optional)
                                </label>
                                <select
                                    value={newPageTemplateId}
                                    onChange={(e) => setNewPageTemplateId(e.target.value)}
                                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                >
                                    <option value="">No template (Blank page)</option>
                                    {PAGE_TEMPLATES.map((template) => (
                                        <option key={template.id} value={template.id}>
                                            {template.name}
                                        </option>
                                    ))}
                                </select>
                                <p className="mt-1 text-[11px] text-slate-400">
                                    Templates add starter sections that you can edit in the builder.
                                </p>
                            </div>



                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setCreateModalOpen(false)}
                                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={creatingPage}
                                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
                                >
                                    {creatingPage ? 'Creating...' : 'Create & Open Builder'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {pageToMove && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <form onSubmit={handleMovePage} className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-start justify-between border-b border-slate-100 px-6 py-5">
                            <div>
                                <h2 className="text-sm font-bold text-slate-800">Move page</h2>
                                <p className="mt-1 text-xs text-slate-500">Choose where “{pageToMove.name}” belongs.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPageToMove(null)}
                                disabled={movingPage}
                                aria-label="Close move page dialog"
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X size={17} />
                            </button>
                        </div>
                        <div className="space-y-4 p-6">
                            {moveError && (
                                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                                    {moveError}
                                </div>
                            )}
                            <div>
                                <label htmlFor="move-page-project" className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Destination
                                </label>
                                <select
                                    id="move-page-project"
                                    value={moveProjectId}
                                    onChange={(event) => setMoveProjectId(event.target.value)}
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                                >
                                    <option value="">Standalone page (not in a project)</option>
                                    {projects.map((project) => (
                                        <option key={project.id} value={project.id}>
                                            {project.name} (/{project.slug})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <p className="text-xs leading-5 text-slate-500">
                                Moving a page changes its published URL to include its project slug. Existing page content and publish status are preserved.
                            </p>
                            {projects.length === 0 && !pageToMove.projectId && (
                                <button
                                    type="button"
                                    onClick={() => navigate('/projects')}
                                    className="text-xs font-semibold text-blue-600 hover:text-blue-800"
                                >
                                    Create a project first
                                </button>
                            )}
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setPageToMove(null)}
                                    disabled={movingPage}
                                    className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={movingPage || (pageToMove.projectId || '') === moveProjectId}
                                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {movingPage ? 'Moving...' : 'Move page'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* ========================================================================= */}
            {/* MODAL: DELETE CONFIRMATION                                                */}
            {/* ========================================================================= */}
            {deleteModalOpen && resourceToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-slate-200 p-6 text-center">
                        <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
                            <Trash2 size={22} />
                        </div>
                        <h3 className="font-bold text-base text-slate-800">
                            Delete {deleteResourceType === 'component' ? 'Component' : 'Page'}?
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                            Are you sure you want to delete <strong className="text-slate-800">"{resourceToDelete.name}"</strong>? This will permanently remove this {deleteResourceType} from the database.
                        </p>

                        <div className="mt-6 flex items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setDeleteModalOpen(false);
                                    setResourceToDelete(null);
                                }}
                                className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmDelete}
                                disabled={deleting}
                                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
                            >
                                {deleting ? 'Deleting...' : 'Delete Permanently'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {profileModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
                        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between">
                            <div>
                                <h2 className="font-bold text-base text-slate-800">My Profile</h2>
                                <p className="text-xs text-slate-500 mt-1">Update your name and profile image.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setProfileModalOpen(false)}
                                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                                aria-label="Close profile editor"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleProfileSave} className="p-6 space-y-5">
                            <div>
                                <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Name
                                </label>
                                <input
                                    id="profile-name"
                                    type="text"
                                    value={profileName}
                                    onChange={(event) => setProfileName(event.target.value)}
                                    maxLength={80}
                                    required
                                    autoFocus
                                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    placeholder="Your name"
                                />
                            </div>

                            <div>
                                <span className="block text-xs font-semibold text-slate-700 mb-2">
                                    Profile image
                                </span>
                                <div className="flex items-center gap-3">
                                    <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden text-slate-400">
                                        {profileImage ? (
                                            <img src={profileImage} alt="Profile preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <User size={22} />
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 cursor-pointer transition-colors">
                                            <Upload size={14} />
                                            Choose image
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                onChange={handleProfileImageChange}
                                                className="sr-only"
                                                aria-label="Choose profile image"
                                            />
                                        </label>
                                        {profileImage && (
                                            <button
                                                type="button"
                                                onClick={() => setProfileImage(null)}
                                                className="px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <p className="text-[11px] text-slate-400 mt-2">PNG, JPEG, or WebP; up to 2 MB.</p>
                            </div>

                            {profileError && (
                                <p className="text-xs text-rose-600" role="alert">{profileError}</p>
                            )}

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setProfileModalOpen(false)}
                                    className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingProfile}
                                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
                                >
                                    {savingProfile ? 'Saving...' : 'Save Profile'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {previewComponentId && (
                <SavedComponentPreviewModal
                    componentId={previewComponentId}
                    onClose={() => setPreviewComponentId(null)}
                />
            )}
            {previewPage && (
                <SavedPagePreviewModal
                    page={previewPage}
                    onClose={() => setPreviewPage(null)}
                />
            )}
        </div>
    );
}
