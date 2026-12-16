import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  createAdminItemDetailSection,
  deleteAdminItemDetailSection,
  reorderAdminItemDetailSections,
  updateAdminItemDetailSection,
} from '../../../services/eventBuilderApi';
import { DETAIL_SECTION_LIBRARY_LIST, getSectionMeta } from '../../builder/builderSchema';
import { AdminAlert, AdminDialog, ConfirmDialog } from '../components/AdminUiPrimitives';
import MediaSlotManager from '../components/MediaSlotManager';
import SectionEditorPanel from './SectionEditorPanel';

/**
 * Individual Card Detail Page Editor (Level 3):
 * Independent section structure, ordering, and media configuration for a single
 * card when `detail_page_enabled` is ON.
 */
export default function CardDetailPageEditor({
  pageId = null,
  item,
  eventSlug,
  detailSections,
  customMedia = [],
  role,
  onReload,
  onBack,
}) {
  const orderedSections = useMemo(
    () =>
      (detailSections || [])
        .filter((ds) => ds.item_id === item?.id)
        .slice()
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [detailSections, item?.id]
  );

  const [selectedSectionId, setSelectedSectionId] = useState(
    () => orderedSections[0]?.id || ''
  );
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [toast, setToast] = useState(null);
  const [draggedId, setDraggedId] = useState('');

  if (!item) return null;

  const activeSection =
    orderedSections.find((s) => s.id === selectedSectionId) ||
    orderedSections[0] ||
    null;

  const hasHero = orderedSections.some((s) => s.section_type === 'hero');

  const handleMove = async (index, delta) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= orderedSections.length) return;
    const copy = orderedSections.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    setBusyId(moved.id);
    const res = await reorderAdminItemDetailSections(
      item.id,
      copy.map((s) => s.id)
    );
    setBusyId('');
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      await onReload({ silent: true });
    }
  };

  const handleDropOn = async (targetIndex) => {
    if (!draggedId) return;
    const fromIndex = orderedSections.findIndex((s) => s.id === draggedId);
    setDraggedId('');
    if (fromIndex < 0 || fromIndex === targetIndex) return;
    const copy = orderedSections.slice();
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(targetIndex, 0, moved);
    const res = await reorderAdminItemDetailSections(
      item.id,
      copy.map((s) => s.id)
    );
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      await onReload({ silent: true });
    }
  };

  const handleToggleVisible = async (sec) => {
    setBusyId(sec.id);
    const res = await updateAdminItemDetailSection(sec.id, {
      is_visible: sec.is_visible === false,
    });
    setBusyId('');
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      await onReload({ silent: true });
    }
  };

  const handleAddSection = async (libMeta) => {
    const defaults = libMeta.defaultSection || {};
    const res = await createAdminItemDetailSection(item.id, {
      section_type: libMeta.type,
      eyebrow: defaults.eyebrow || '',
      heading: defaults.heading || libMeta.label,
      subheading: defaults.subheading || '',
      content: defaults.content || '',
      layout_config: defaults.layout_config || {},
      source_config: defaults.source_config || {},
      section_data: defaults.section_data || {},
      is_visible: true,
      display_order: orderedSections.length,
    });
    setAddModalOpen(false);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setSelectedSectionId(res.data.id);
      setToast({ variant: 'success', message: `Added "${libMeta.label}" detail section.` });
      await onReload({ silent: true });
    }
  };

  const handleSaveDetailSection = async (detailSectionId, payload) => {
    const res = await updateAdminItemDetailSection(detailSectionId, payload);
    if (!res.error) {
      await onReload({ silent: true });
    }
    return res;
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteAdminItemDetailSection(deleteTarget.id);
    setBusyId('');
    setDeleteTarget(null);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setSelectedSectionId('');
      await onReload({ silent: true });
    }
  };

  return (
    <div className="space-y-5">
      <div className="da-card rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="da-accent inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Card Collection
          </button>
          <h4 className="datara-heading da-text mt-1 text-lg font-extrabold">
            Detail Page: {item.title}
          </h4>
          <p className="da-muted text-xs">
            Public route when published:{' '}
            <code>
              /datara/events/{eventSlug}/{item.slug || '<slug>'}
            </code>
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="da-btn-primary datara-mono-label inline-flex min-h-[38px] items-center gap-1.5 rounded px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Detail Section
        </button>
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* Detail Page Hero Banners for this card */}
      <div className="da-panel rounded-lg p-4 space-y-3">
        <p className="da-muted text-xs font-extrabold uppercase tracking-wider">
          Detail Page Hero Banners (Optional — falls back to card poster if omitted)
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          <MediaSlotManager
            entityType="event_section_item"
            entityId={item.id}
            slot="landscape_banner"
            label="Detail Landscape Banner (16:9)"
            bucketColumn="landscape_banner_bucket"
            pathColumn="landscape_banner_path"
            externalUrlColumn="landscape_banner_external_url"
            record={item}
            role={role}
            onUpdated={() => onReload({ silent: true })}
          />
          <MediaSlotManager
            entityType="event_section_item"
            entityId={item.id}
            slot="portrait_banner"
            label="Detail Portrait Banner (9:16 Mobile)"
            bucketColumn="portrait_banner_bucket"
            pathColumn="portrait_banner_path"
            externalUrlColumn="portrait_banner_external_url"
            record={item}
            role={role}
            onUpdated={() => onReload({ silent: true })}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-2.5">
          <p className="da-muted text-xs font-extrabold uppercase tracking-wider">
            Detail Page Structure ({orderedSections.length})
          </p>
          {orderedSections.length === 0 ? (
            <div className="da-inset rounded-lg border p-4 text-xs da-muted">
              No detail sections yet. Click &ldquo;Add Detail Section&rdquo; to build this card&apos;s detail page.
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Card detail sections">
              {orderedSections.map((sec, idx) => {
                const isSelected = activeSection?.id === sec.id;
                const meta = getSectionMeta(sec.section_type);
                return (
                  <li
                    key={sec.id}
                    draggable
                    onDragStart={() => setDraggedId(sec.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOn(idx)}
                    className={`rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? 'border-[#5B1E84] bg-[#F5E11B]/20 ring-2 ring-[#5B1E84]/30'
                        : 'da-card'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSectionId(sec.id)}
                        className="flex flex-1 items-start gap-2 text-left min-w-0"
                      >
                        <GripVertical
                          className="mt-0.5 h-4 w-4 shrink-0 da-muted cursor-grab"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <span className="da-accent block text-[10px] font-extrabold uppercase tracking-wider">
                            {meta.label}
                          </span>
                          <span className="da-text block truncate text-sm font-bold">
                            {sec.heading || meta.label}
                          </span>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0 || busyId === sec.id}
                          onClick={() => handleMove(idx, -1)}
                          aria-label={`Move ${sec.heading || meta.label} up`}
                          className="da-btn-secondary rounded p-1 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedSections.length - 1 || busyId === sec.id}
                          onClick={() => handleMove(idx, 1)}
                          aria-label={`Move ${sec.heading || meta.label} down`}
                          className="da-btn-secondary rounded p-1 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === sec.id}
                          onClick={() => handleToggleVisible(sec)}
                          aria-label={sec.is_visible === false ? 'Show section' : 'Hide section'}
                          className="da-btn-secondary rounded p-1"
                        >
                          {sec.is_visible === false ? (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === sec.id}
                          onClick={() => setDeleteTarget(sec)}
                          aria-label={`Delete ${sec.heading || meta.label}`}
                          className="da-btn-danger rounded border p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7">
          {activeSection ? (
            <div className="da-card rounded-lg p-5">
              <SectionEditorPanel
                section={activeSection}
                pageId={pageId || item?.page_id || null}
                customMedia={customMedia}
                role={role}
                isDetailSection
                onSave={handleSaveDetailSection}
                onMediaUpdated={() => onReload({ silent: true })}
              />
            </div>
          ) : (
            <div className="da-card rounded-lg p-6 text-sm da-muted">
              Select a detail section on the left or add a new one.
            </div>
          )}
        </div>
      </div>

      <AdminDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Detail Page Section"
        subtitle="Choose any reusable section for this card's detail page."
        maxWidthClass="w-full max-w-2xl"
        dismissOnBackdrop
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {DETAIL_SECTION_LIBRARY_LIST.map((lib) => {
            const disabled = lib.singleton && hasHero;
            return (
              <button
                key={lib.type}
                type="button"
                disabled={disabled}
                onClick={() => handleAddSection(lib)}
                className="da-card rounded-lg p-3.5 text-left hover:border-[#E61C7A] disabled:opacity-45"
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Detail Section?"
        message={`Remove "${deleteTarget?.heading || deleteTarget?.section_type || ''}" from this card's detail page?`}
        confirmLabel="Delete Section"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
