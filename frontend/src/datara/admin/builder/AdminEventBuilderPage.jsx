import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Copy,
  Eye,
  EyeOff,
  Globe,
  GripVertical,
  Layers,
  LayoutTemplate,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  applyTemplateToAdminEventPage,
  buildDraftPreviewPage,
  createAdminPageSection,
  deleteAdminPageSection,
  duplicateAdminPageSection,
  ensureAdminEventPage,
  getAdminEventBuilderWorkspace,
  publishAdminEventPage,
  reorderAdminPageSections,
  unpublishAdminEventPage,
  updateAdminEventPage,
  updateAdminPageSection,
} from '../../../services/eventBuilderApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import {
  BUILDER_PAGE_MODES,
  getEventLegacyRendererInfo,
  getSectionMeta,
  PAGE_TEMPLATE_LIST,
  SECTION_LIBRARY_LIST,
} from '../../builder/builderSchema';
import BuilderPageRenderer from '../../builder/renderer/BuilderPageRenderer';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import LoadingState from '../../components/LoadingState';
import { AdminAlert, AdminDialog, AdminStatusBadge, ConfirmDialog } from '../components/AdminUiPrimitives';
import { formatKolkataDateTime } from '../utils/adminFormatters';
import CardCollectionManager from './CardCollectionManager';
import SectionEditorPanel from './SectionEditorPanel';
import { supabase } from '../../../lib/supabaseClient';
import {
  collectStagingPreviewPaths,
  hydrateStagingPreviewSnapshot,
} from './previewStagingMedia';

/**
 * Full DATARA Event Builder Workspace mounted at /datara/admin/events/:eventId/builder.
 * Separates Draft Editing, Preview, Page Revisions, and Explicit Publishing.
 */
export default function AdminEventBuilderPage({ role }) {
  const { eventId } = useParams();
  const [workspace, setWorkspace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [activeTab, setActiveTab] = useState('structure'); // 'structure' | 'preview' | 'revisions'
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [pendingModeChange, setPendingModeChange] = useState(null);
  const [modeError, setModeError] = useState('');
  const [draggedId, setDraggedId] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [previewIncludeHidden, setPreviewIncludeHidden] = useState(true);
  const [previewDetailItem, setPreviewDetailItem] = useState(null);
  const [signedStagingUrls, setSignedStagingUrls] = useState({});

  const canPublish = hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_PUBLISH);
  const canCreateDraft = hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_CREATE_DRAFT);

  const loadWorkspace = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      const res = await getAdminEventBuilderWorkspace(eventId);
      if (!silent) setLoading(false);
      if (res.error) {
        if (!silent) setError(res.error.message || 'Unable to load event builder.');
        return;
      }
      setWorkspace(res.data);
      const firstId = res.data?.sections?.[0]?.id || '';
      setSelectedSectionId((prev) =>
        res.data?.sections?.some((s) => s.id === prev) ? prev : firstId
      );
    },
    [eventId]
  );

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const sections = useMemo(() => {
    const list = workspace?.sections || [];
    return list.slice().sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  }, [workspace?.sections]);

  const activeSection = sections.find((s) => s.id === selectedSectionId) || sections[0] || null;
  const hasHero = sections.some((s) => s.section_type === 'hero');

  const previewSnapshot = useMemo(() => {
    if (!workspace) return null;
    return buildDraftPreviewPage(workspace, { includeHidden: previewIncludeHidden });
  }, [workspace, previewIncludeHidden]);

  const stagingPreviewPaths = useMemo(
    () => collectStagingPreviewPaths(previewSnapshot),
    [previewSnapshot]
  );

  useEffect(() => {
    let cancelled = false;
    if (
      activeTab !== 'preview' ||
      stagingPreviewPaths.length === 0 ||
      !supabase ||
      typeof supabase.storage?.from !== 'function'
    ) {
      return undefined;
    }

    (async () => {
      try {
        const { data } = await supabase.storage
          .from('datara-private-staging')
          .createSignedUrls(stagingPreviewPaths, 3600);
        if (cancelled || !Array.isArray(data)) return;
        const map = {};
        for (const entry of data) {
          if (entry?.path && entry?.signedUrl) {
            map[entry.path] = entry.signedUrl;
          }
        }
        setSignedStagingUrls(map);
      } catch {
        // Leave staged placeholders in place if signed URL generation is unavailable.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeTab, stagingPreviewPaths]);

  const hydratedPreviewSnapshot = useMemo(
    () => hydrateStagingPreviewSnapshot(previewSnapshot, signedStagingUrls),
    [previewSnapshot, signedStagingUrls]
  );

  const resolvedPreviewDetailItem = useMemo(() => {
    if (!previewDetailItem) return null;
    if (!hydratedPreviewSnapshot?.sections) return previewDetailItem;
    for (const sec of hydratedPreviewSnapshot.sections) {
      const match = (sec.items || []).find((it) => it.id === previewDetailItem.id);
      if (match) return match;
    }
    return previewDetailItem;
  }, [previewDetailItem, hydratedPreviewSnapshot]);

  const handleInitializeWithTemplate = async (templateKey) => {
    setBusyAction('template');
    setToast(null);
    let res;
    if (!workspace?.page) {
      res = await ensureAdminEventPage(eventId, { templateKey, applyTemplate: true });
    } else {
      res = await applyTemplateToAdminEventPage(
        workspace.page.id,
        templateKey,
        workspace.event
      );
    }
    setBusyAction('');
    setTemplateModalOpen(false);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setToast({
        variant: 'success',
        message: 'Preset starter sections created in draft. Customize, reorder, or add sections freely.',
      });
      await loadWorkspace({ silent: true });
    }
  };

  const handleMoveSection = async (fromIndex, toIndex) => {
    if (!workspace?.page?.id) return;
    if (toIndex < 0 || toIndex >= sections.length || fromIndex === toIndex) return;
    const copy = sections.slice();
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    setBusyAction(`move-${moved.id}`);
    const res = await reorderAdminPageSections(
      workspace.page.id,
      copy.map((s) => s.id)
    );
    setBusyAction('');
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await loadWorkspace({ silent: true });
  };

  const handleDropSection = async (targetIndex) => {
    if (!draggedId || !workspace?.page?.id) return;
    const fromIndex = sections.findIndex((s) => s.id === draggedId);
    setDraggedId('');
    if (fromIndex < 0 || fromIndex === targetIndex) return;
    await handleMoveSection(fromIndex, targetIndex);
  };

  const handleToggleVisibility = async (sec) => {
    setBusyAction(`vis-${sec.id}`);
    const res = await updateAdminPageSection(sec.id, { is_visible: sec.is_visible === false });
    setBusyAction('');
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await loadWorkspace({ silent: true });
  };

  const handleAddSection = async (libMeta) => {
    if (!workspace?.page?.id) return;
    const defaults = libMeta.defaultSection || {};
    const insertOrder = libMeta.type === 'hero' ? 0 : sections.length;
    setBusyAction('add-section');
    const res = await createAdminPageSection(workspace.page.id, {
      section_type: libMeta.type,
      eyebrow: defaults.eyebrow || '',
      heading:
        defaults.heading ||
        (libMeta.type === 'hero' ? workspace.event?.title || 'Event Hero' : libMeta.label),
      subheading: defaults.subheading || '',
      content: defaults.content || '',
      layout_config: defaults.layout_config || {},
      source_config: defaults.source_config || {},
      section_data: defaults.section_data || {},
      is_visible: true,
      display_order: insertOrder,
    });
    setBusyAction('');
    setAddSectionOpen(false);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setSelectedSectionId(res.data.id);
      setToast({ variant: 'success', message: `Added "${libMeta.label}" section to draft.` });
      await loadWorkspace({ silent: true });
    }
  };

  const handleDuplicateSection = async (sec) => {
    setBusyAction(`dup-${sec.id}`);
    const res = await duplicateAdminPageSection(sec.id, sections.length);
    setBusyAction('');
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setSelectedSectionId(res.data.id);
      setToast({ variant: 'success', message: `Duplicated "${sec.heading || sec.section_type}".` });
      await loadWorkspace({ silent: true });
    }
  };

  const handleConfirmDeleteSection = async () => {
    if (!deleteTarget) return;
    setBusyAction(`del-${deleteTarget.id}`);
    const res = await deleteAdminPageSection(deleteTarget.id);
    setBusyAction('');
    setDeleteTarget(null);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setSelectedSectionId('');
      await loadWorkspace({ silent: true });
    }
  };

  const handleSaveSection = async (sectionId, payload) => {
    const res = await updateAdminPageSection(sectionId, payload);
    if (!res.error) {
      await loadWorkspace({ silent: true });
    }
    return res;
  };

  const handlePublish = async () => {
    if (!workspace?.page?.id || !canPublish) return;
    if (workspace.page.page_mode === BUILDER_PAGE_MODES.LEGACY_CUSTOM) {
      setToast({
        variant: 'info',
        message:
          'This page is currently in Legacy mode. Switch to Builder-Managed Page in Revisions & Mode before publishing a Builder revision.',
      });
      return;
    }
    setBusyAction('publish');
    setToast(null);
    const res = await publishAdminEventPage(workspace.page.id, 'Published via Event Builder');
    setBusyAction('');
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setToast({
        variant: 'success',
        message: `Published revision #${res.data?.revision_number || ''} live.`,
      });
      await loadWorkspace({ silent: true });
    }
  };

  const handleUnpublish = async () => {
    if (!workspace?.page?.id || !canPublish) return;
    setBusyAction('unpublish');
    setToast(null);
    const res = await unpublishAdminEventPage(workspace.page.id);
    setBusyAction('');
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setToast({
        variant: 'info',
        message: 'Builder page unpublished. Existing draft content and revisions remain intact.',
      });
      await loadWorkspace({ silent: true });
    }
  };

  const executePageModeChange = async (nextMode) => {
    if (!workspace?.page?.id || !canPublish || busyAction === 'mode') return;
    setModeError('');
    setToast(null);
    setBusyAction('mode');
    const res = await updateAdminEventPage(workspace.page.id, { page_mode: nextMode });
    setBusyAction('');

    if (res.error || res.data?.page_mode !== nextMode) {
      const errMsg =
        res.error?.message ||
        'Unable to confirm the updated rendering mode from the database. Previous mode preserved.';
      setModeError(errMsg);
      setToast({ variant: 'error', message: errMsg });
      return;
    }

    setPendingModeChange(null);
    setWorkspace((prev) => (prev ? { ...prev, page: { ...prev.page, ...res.data } } : prev));
    const legacyInfoForEvent = getEventLegacyRendererInfo(workspace.event?.slug);
    const modeLabel =
      nextMode === BUILDER_PAGE_MODES.LEGACY_CUSTOM
        ? `Legacy Mode (${legacyInfoForEvent.label})`
        : 'Builder-Managed Page';
    setToast({
      variant: 'success',
      message: `Public rendering mode switched to ${modeLabel}. Change is active immediately without publishing a new revision; all existing Builder revisions are preserved.`,
    });
    await loadWorkspace({ silent: true });
  };

  const handlePageModeChange = async (nextMode) => {
    if (
      !workspace?.page?.id ||
      !canPublish ||
      busyAction === 'mode' ||
      nextMode === workspace.page.page_mode
    ) {
      return;
    }

    if (
      workspace.page.status === 'published' ||
      Boolean(workspace.page.published_revision_id)
    ) {
      setModeError('');
      setPendingModeChange(nextMode);
      return;
    }

    await executePageModeChange(nextMode);
  };

  if (loading) {
    return <LoadingState message="Loading DATARA Event Builder..." />;
  }

  if (error || !workspace?.event) {
    return (
      <ErrorState
        title="Unable to Load Event Builder"
        message={error || 'Target event could not be loaded.'}
        onRetry={loadWorkspace}
      />
    );
  }

  const { event, page, items = [], detailSections = [], revisions = [] } = workspace;
  const legacyInfo = getEventLegacyRendererInfo(event?.slug);
  const isLegacyMode = page?.page_mode === BUILDER_PAGE_MODES.LEGACY_CUSTOM;
  const activePublishedRevision =
    revisions.find((r) => r.id === page?.published_revision_id) ||
    revisions.find((r) => r.status === 'published') ||
    null;

  return (
    <div className="space-y-5">
      {/* Top Builder Header */}
      <div className="da-card rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to="/datara/admin/content/events"
              className="da-accent inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to Events
            </Link>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h3 className="datara-heading da-text text-xl font-extrabold">
                Event Builder: {event.title}
              </h3>
              <AdminStatusBadge value={event.status} />
              {page && <AdminStatusBadge value={page.status} />}
              {page && (
                <span className="da-subtle-pill rounded border border-[var(--da-border)] px-2 py-0.5 text-[11px] font-extrabold">
                  {isLegacyMode ? 'Mode: Legacy Fallback' : 'Mode: Builder-Managed'}
                </span>
              )}
              {page && isLegacyMode ? (
                <span className="rounded border border-[#5E1A93]/40 bg-[#F0E3C4] px-2 py-0.5 text-[11px] font-bold text-[#5E1A93]">
                  Legacy Mode Active Live (Builder Revisions Preserved)
                </span>
              ) : (
                page?.has_unpublished_changes && (
                  <span className="rounded border border-[#170C2B] bg-[#FFE02E] px-2 py-0.5 text-[11px] font-extrabold text-[#170C2B]">
                    Unsaved Draft Changes Relative to Live
                  </span>
                )
              )}
            </div>
            <p className="da-muted mt-1 text-xs">
              Public Event URL: <code>/datara/events/{event.slug}</code>
              {page?.published_at && ` · Last published ${formatKolkataDateTime(page.published_at)}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {page && (
              <button
                type="button"
                onClick={() => {
                  setPreviewDetailItem(null);
                  setActiveTab((t) => (t === 'preview' ? 'structure' : 'preview'));
                }}
                className="da-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded px-3.5 py-2 text-xs font-bold"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {activeTab === 'preview' ? 'Back to Editor' : 'Preview Draft'}
              </button>
            )}
            {page && canPublish && page.status === 'published' && (
              <button
                type="button"
                disabled={busyAction === 'unpublish'}
                onClick={handleUnpublish}
                className="da-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded px-3.5 py-2 text-xs font-bold"
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Unpublish Page
              </button>
            )}
            {page && canPublish && (
              <button
                type="button"
                disabled={busyAction === 'publish' || sections.length === 0 || isLegacyMode}
                title={
                  isLegacyMode
                    ? 'Switch back to Builder-Managed mode in Revisions & Mode to publish a Builder revision.'
                    : 'Publish saved Builder draft sections live'
                }
                onClick={handlePublish}
                className="da-btn-primary datara-mono-label inline-flex min-h-[40px] items-center gap-1.5 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider disabled:opacity-50"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === 'publish' ? 'Publishing...' : 'Publish Changes'}
              </button>
            )}
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        {page && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--da-border)] pt-3">
            <button
              type="button"
              onClick={() => setActiveTab('structure')}
              className={
                activeTab === 'structure'
                  ? 'da-btn-primary rounded px-3 py-1.5 text-xs font-extrabold'
                  : 'da-btn-secondary rounded px-3 py-1.5 text-xs font-bold'
              }
            >
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Page Structure &amp; Editor
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewDetailItem(null);
                setActiveTab('preview');
              }}
              className={
                activeTab === 'preview'
                  ? 'da-btn-primary rounded px-3 py-1.5 text-xs font-extrabold'
                  : 'da-btn-secondary rounded px-3 py-1.5 text-xs font-bold'
              }
            >
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Draft Preview
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('revisions')}
              className={
                activeTab === 'revisions'
                  ? 'da-btn-primary rounded px-3 py-1.5 text-xs font-extrabold'
                  : 'da-btn-secondary rounded px-3 py-1.5 text-xs font-bold'
              }
            >
              Revisions &amp; Mode ({revisions.length})
            </button>
            {canCreateDraft && (
              <button
                type="button"
                onClick={() => setTemplateModalOpen(true)}
                className="da-btn-secondary ml-auto inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold"
              >
                <LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />
                Apply Starting Template
              </button>
            )}
          </div>
        )}
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      {!page ? (
        /* Uninitialized Event Builder onboarding */
        <div className="da-card rounded-lg p-6 space-y-5">
          <div>
            <span className="da-accent text-xs font-extrabold uppercase tracking-wider">
              Get Started
            </span>
            <h4 className="datara-heading da-text mt-1 text-lg font-extrabold">
              Choose a Starting Preset for &ldquo;{event.title}&rdquo;
            </h4>
            <p className="da-muted mt-1 text-xs">
              Presets create initial draft sections that you can freely edit, reorder, hide, or delete. No public page is changed until you publish.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PAGE_TEMPLATE_LIST.map((tpl) => (
              <button
                key={tpl.key}
                type="button"
                disabled={busyAction === 'template'}
                onClick={() => handleInitializeWithTemplate(tpl.key)}
                className="da-card flex flex-col justify-between rounded-lg p-4 text-left hover:border-[#E6177C]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#E6177C]" aria-hidden="true" />
                    <span className="da-text font-extrabold text-sm">{tpl.label}</span>
                  </div>
                  <p className="da-muted mt-1.5 text-xs">{tpl.description}</p>
                </div>
                <span className="da-accent mt-3 text-[11px] font-extrabold uppercase tracking-wider">
                  {tpl.sections.length} Sections &rarr;
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : activeTab === 'preview' ? (
        <div className="space-y-4">
          <div className="da-panel flex flex-wrap items-center justify-between gap-3 rounded-lg p-4">
            <div>
              <p className="da-text text-sm font-extrabold">
                Authorized Draft Preview
                {previewDetailItem ? ` - Card Detail: ${previewDetailItem.title}` : ''}
              </p>
              <p className="da-muted text-xs">
                Displays your latest saved draft configuration. Public visitors only see the published revision until you click Publish Changes.
              </p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold da-text cursor-pointer">
              <input
                type="checkbox"
                checked={previewIncludeHidden}
                onChange={(e) => setPreviewIncludeHidden(e.target.checked)}
                className="h-4 w-4 accent-[#5E1A93]"
              />
              Include hidden draft sections
            </label>
          </div>

          <div
            data-testid="builder-preview-canvas"
            className="datara-root datara-builder-preview-canvas rounded-xl border-2 border-[#170C2B] bg-[#F3E8CF] text-[#170C2B] overflow-hidden"
          >
            {hydratedPreviewSnapshot ? (
              <BuilderPageRenderer
                pageSnapshot={hydratedPreviewSnapshot}
                event={event}
                detailItem={resolvedPreviewDetailItem}
                isPreview
                backLabel={`Back to ${event.title} Preview`}
                onPreviewItemDetail={(item) => setPreviewDetailItem(item)}
                onPreviewBack={() => setPreviewDetailItem(null)}
              />
            ) : (
              <div className="p-8">
                <EmptyState
                  title="Nothing to Preview Yet"
                  description="Add sections to build your event page."
                />
              </div>
            )}
          </div>
        </div>
      ) : activeTab === 'revisions' ? (
        <div className="space-y-5">
          <div className="da-card rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="datara-heading da-text text-base font-extrabold">
                  Page Rendering Mode
                </h4>
                <p className="da-muted mt-0.5 text-xs">
                  Controls which public page renders at <code>/datara/events/{event.slug}</code>. Switching modes takes effect immediately on the public route and never deletes or overwrites Builder revisions.
                </p>
              </div>
              <span className="da-subtle-pill rounded border border-[var(--da-border)] px-2.5 py-1 text-xs font-extrabold">
                Active: {isLegacyMode ? 'Legacy Mode' : 'Builder-Managed Page'}
              </span>
            </div>

            {modeError && (
              <AdminAlert
                variant="error"
                title="Mode Switch Failed"
                message={modeError}
                onDismiss={() => setModeError('')}
              />
            )}

            <div className="da-alert-info rounded border p-3 text-xs space-y-1">
              <p className="font-bold">
                Current public output:{' '}
                {event.status !== 'published'
                  ? 'Event is not published yet (hidden from public visitors).'
                  : isLegacyMode
                  ? `${legacyInfo.label} (Legacy Mode)`
                  : activePublishedRevision
                  ? `Event Builder Revision #${activePublishedRevision.revision_number}`
                  : page.status === 'published'
                  ? 'Published Builder Page'
                  : `Draft Builder page (public visitors currently see ${legacyInfo.label} until published).`}
              </p>
              <p>
                {legacyInfo.type === 'flagship_custom'
                  ? `This event has a registered flagship React component (${legacyInfo.componentName}).`
                  : `No bespoke flagship React component exists for "${event.slug}"; in Legacy mode the public route uses the ${legacyInfo.label} (${legacyInfo.componentName}).`}
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {[
                {
                  value: BUILDER_PAGE_MODES.BUILDER,
                  label: 'Builder-Managed Page',
                  description:
                    'Uses the latest published Event Builder revision on the public route. Do not click Publish Changes unless you want to publish new Builder draft edits.',
                },
                {
                  value: BUILDER_PAGE_MODES.LEGACY_CUSTOM,
                  label:
                    legacyInfo.type === 'flagship_custom'
                      ? 'Legacy Custom Page'
                      : 'Legacy Fallback Page (Standard Detail)',
                  description:
                    legacyInfo.type === 'flagship_custom'
                      ? `Renders ${legacyInfo.label}. Existing Builder revisions remain preserved and Publish Changes is paused until you switch back.`
                      : `Renders the ${legacyInfo.label} (${legacyInfo.componentName}) instead of the Builder page. Existing Builder revisions remain preserved and Publish Changes is paused until you switch back.`,
                },
              ].map((opt) => {
                const isSelected = page.page_mode === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`da-inset flex items-start gap-2.5 rounded border p-3 text-xs cursor-pointer ${
                      isSelected ? 'ring-2 ring-[#5E1A93]/40 border-[#5E1A93]' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="page_mode"
                      value={opt.value}
                      checked={isSelected}
                      disabled={busyAction === 'mode' || !canPublish}
                      onChange={() => handlePageModeChange(opt.value)}
                      className="mt-0.5 h-4 w-4 accent-[#5E1A93]"
                    />
                    <span className="space-y-1">
                      <span className="da-text block font-extrabold">{opt.label}</span>
                      <span className="da-muted block leading-relaxed">{opt.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {!canPublish && (
              <p className="da-muted text-[11px] font-semibold">
                Only active Admin or Super Admin roles can change the public rendering mode.
              </p>
            )}
          </div>

          <div className="da-card rounded-lg p-5 space-y-3">
            <h4 className="datara-heading da-text text-base font-extrabold">
              Published Revisions History
            </h4>
            {revisions.length === 0 ? (
              <p className="da-muted text-xs">
                No revisions published yet. This page is currently draft-only and hidden from public visitors.
              </p>
            ) : (
              <ul className="space-y-2">
                {revisions.map((rev) => (
                  <li
                    key={rev.id}
                    className="da-inset flex flex-wrap items-center justify-between gap-2 rounded border p-3 text-xs"
                  >
                    <div>
                      <span className="da-text font-extrabold">
                        Revision #{rev.revision_number}
                      </span>{' '}
                      <AdminStatusBadge value={rev.status} />
                      {rev.summary && <p className="da-muted mt-0.5">{rev.summary}</p>}
                    </div>
                    <span className="da-muted">{formatKolkataDateTime(rev.published_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        /* Structure & Editor Workspace */
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Page Structure List */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="da-muted text-xs font-extrabold uppercase tracking-wider">
                Page Structure ({sections.length})
              </h4>
              {canCreateDraft && (
                <button
                  type="button"
                  onClick={() => setAddSectionOpen(true)}
                  className="da-btn-primary datara-mono-label inline-flex min-h-[36px] items-center gap-1.5 rounded px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Section
                </button>
              )}
            </div>

            {sections.length === 0 ? (
              <div className="da-card rounded-lg p-5 text-center space-y-3">
                <p className="da-muted text-xs">
                  No sections on this page yet. Add individual sections or apply a starting template.
                </p>
              </div>
            ) : (
              <ul className="space-y-2" aria-label="Event page sections">
                {sections.map((sec, idx) => {
                  const meta = getSectionMeta(sec.section_type);
                  const isSelected = activeSection?.id === sec.id;
                  const isHero = sec.section_type === 'hero';
                  return (
                    <li
                      key={sec.id}
                      draggable={!isHero}
                      onDragStart={() => !isHero && setDraggedId(sec.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropSection(idx)}
                      className={`rounded-lg border p-3 transition-colors ${
                        isSelected
                          ? 'border-[#5E1A93] bg-[#FFE02E]/20 ring-2 ring-[#5E1A93]/30'
                          : 'da-card'
                      } ${sec.is_visible === false ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSectionId(sec.id)}
                          className="flex flex-1 items-start gap-2 text-left min-w-0"
                        >
                          {!isHero && (
                            <GripVertical
                              className="mt-0.5 h-4 w-4 shrink-0 da-muted cursor-grab"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="da-accent block text-[10px] font-extrabold uppercase tracking-wider">
                              {isHero ? 'Hero (Pinned)' : meta.label}
                            </span>
                            <span className="da-text block truncate text-sm font-bold">
                              {sec.heading || meta.label}
                            </span>
                            {sec.section_type === 'card_collection' && (
                              <span className="da-muted block text-[11px]">
                                {sec.source_config?.mode === 'source'
                                  ? `Source: ${sec.source_config.sourceType}`
                                  : `${items.filter((i) => i.section_id === sec.id).length} custom cards`}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0 || Boolean(busyAction)}
                            onClick={() => handleMoveSection(idx, 0)}
                            aria-label={`Move ${sec.heading || meta.label} to top`}
                            title="Move to Top"
                            className="da-btn-secondary rounded p-1 disabled:opacity-40"
                          >
                            <ChevronsUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0 || Boolean(busyAction)}
                            onClick={() => handleMoveSection(idx, idx - 1)}
                            aria-label={`Move ${sec.heading || meta.label} up`}
                            title="Move Up"
                            className="da-btn-secondary rounded p-1 disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1 || Boolean(busyAction)}
                            onClick={() => handleMoveSection(idx, idx + 1)}
                            aria-label={`Move ${sec.heading || meta.label} down`}
                            title="Move Down"
                            className="da-btn-secondary rounded p-1 disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sections.length - 1 || Boolean(busyAction)}
                            onClick={() => handleMoveSection(idx, sections.length - 1)}
                            aria-label={`Move ${sec.heading || meta.label} to bottom`}
                            title="Move to Bottom"
                            className="da-btn-secondary rounded p-1 disabled:opacity-40"
                          >
                            <ChevronsDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => handleToggleVisibility(sec)}
                            aria-label={sec.is_visible === false ? `Show ${sec.heading || meta.label}` : `Hide ${sec.heading || meta.label}`}
                            title={sec.is_visible === false ? 'Show section' : 'Hide section'}
                            className="da-btn-secondary rounded p-1"
                          >
                            {sec.is_visible === false ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          {!isHero && (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() => handleDuplicateSection(sec)}
                                aria-label={`Duplicate ${sec.heading || meta.label}`}
                                title="Duplicate"
                                className="da-btn-secondary rounded p-1"
                              >
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyAction)}
                                onClick={() => setDeleteTarget(sec)}
                                aria-label={`Delete ${sec.heading || meta.label}`}
                                title="Delete"
                                className="da-btn-danger rounded border p-1"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Right: Active Section / Card Collection Editor */}
          <div className="lg:col-span-7">
            {activeSection ? (
              <div className="da-card rounded-lg p-5">
                {activeSection.section_type === 'card_collection' ? (
                  <CardCollectionManager
                    pageId={page.id}
                    eventId={event.id}
                    eventSlug={event.slug}
                    section={activeSection}
                    pageSections={sections}
                    items={items}
                    detailSections={detailSections}
                    customMedia={workspace.customMedia || []}
                    role={role}
                    onReload={loadWorkspace}
                  />
                ) : (
                  <SectionEditorPanel
                    section={activeSection}
                    pageId={page.id}
                    customMedia={workspace.customMedia || []}
                    role={role}
                    onSave={handleSaveSection}
                    onMediaUpdated={() => loadWorkspace({ silent: true })}
                  />
                )}
              </div>
            ) : (
              <div className="da-card rounded-lg p-6 text-sm da-muted">
                Select a section from Page Structure to edit its content and layout.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add Section Modal */}
      <AdminDialog
        open={addSectionOpen}
        onClose={() => setAddSectionOpen(false)}
        title="Add Section to Event Page"
        subtitle="Select any reusable section from the DATARA section library."
        maxWidthClass="w-full max-w-3xl"
        dismissOnBackdrop
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {SECTION_LIBRARY_LIST.map((lib) => {
            const disabled = Boolean(lib.singleton && hasHero);
            return (
              <button
                key={lib.type}
                type="button"
                disabled={disabled || busyAction === 'add-section'}
                onClick={() => handleAddSection(lib)}
                className="da-card rounded-lg p-3.5 text-left hover:border-[#E6177C] disabled:opacity-45"
              >
                <span className="da-accent text-[10px] font-extrabold uppercase tracking-wider">
                  {lib.category}
                </span>
                <p className="da-text mt-0.5 text-sm font-extrabold">{lib.label}</p>
                <p className="da-muted mt-1 text-xs">{lib.description}</p>
              </button>
            );
          })}
        </div>
      </AdminDialog>

      {/* Apply Starting Template Modal */}
      <AdminDialog
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        title="Apply Starting Template Preset"
        subtitle="Replaces current draft sections with editable starter sections. Published revision stays untouched until you re-publish."
        maxWidthClass="w-full max-w-3xl"
        dismissOnBackdrop
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {PAGE_TEMPLATE_LIST.map((tpl) => (
            <button
              key={tpl.key}
              type="button"
              disabled={busyAction === 'template'}
              onClick={() => handleInitializeWithTemplate(tpl.key)}
              className="da-card rounded-lg p-3.5 text-left hover:border-[#E6177C]"
            >
              <p className="da-text text-sm font-extrabold">{tpl.label}</p>
              <p className="da-muted mt-1 text-xs">{tpl.description}</p>
            </button>
          ))}
        </div>
      </AdminDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Page Section?"
        message={`Delete "${deleteTarget?.heading || deleteTarget?.section_type || ''}" from your draft? Any cards inside this collection will also be removed from the draft.`}
        confirmLabel="Delete Section"
        onConfirm={handleConfirmDeleteSection}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingModeChange)}
        title={
          pendingModeChange === BUILDER_PAGE_MODES.LEGACY_CUSTOM
            ? 'Switch Public Page to Legacy Mode?'
            : 'Restore Public Page to Builder-Managed Mode?'
        }
        message={
          pendingModeChange === BUILDER_PAGE_MODES.LEGACY_CUSTOM
            ? `Public visitors at /datara/events/${event.slug} will immediately see "${legacyInfo.label}" instead of the Event Builder page. All ${revisions.length} Builder revision(s) and draft edits remain saved and untouched.`
            : `Public visitors at /datara/events/${event.slug} will immediately see ${
                activePublishedRevision
                  ? `published Builder Revision #${activePublishedRevision.revision_number}`
                  : 'your published Event Builder revision'
              } instead of "${legacyInfo.label}". No new revision will be created.`
        }
        confirmLabel={
          pendingModeChange === BUILDER_PAGE_MODES.LEGACY_CUSTOM
            ? 'Switch to Legacy Mode'
            : 'Restore Builder Mode'
        }
        busy={busyAction === 'mode'}
        errorMessage={modeError}
        onConfirm={() => executePageModeChange(pendingModeChange)}
        onCancel={() => {
          setPendingModeChange(null);
          setModeError('');
        }}
      />
    </div>
  );
}
