import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  CARD_ACTION_OPTIONS,
  CARD_ALIGNMENT_OPTIONS,
  CARD_COLUMN_OPTIONS,
  CARD_LAYOUT_OPTIONS,
  CARD_SORT_OPTIONS,
  CARD_TYPE_OPTIONS,
  IMAGE_PLACEMENT_OPTIONS,
  IMAGE_RATIO_OPTIONS,
  slugifyBuilderText,
  SOURCE_TYPE_OPTIONS,
} from '../../builder/builderSchema';
import {
  createAdminSectionItem,
  deleteAdminSectionItem,
  duplicateAdminSectionItem,
  reorderAdminSectionItems,
  updateAdminPageSection,
  updateAdminSectionItem,
} from '../../../services/eventBuilderApi';
import {
  deleteAdminTechnicalPreEvent,
  listAdminEvents,
  listAdminTechnicalPreEvents,
} from '../../../services/dataraAdminApi';
import { CONTENT_ENTITIES } from '../config/contentEntities';
import AdminContentForm from '../components/AdminContentForm';
import { AdminAlert, AdminDialog, AdminStatusBadge, ConfirmDialog } from '../components/AdminUiPrimitives';
import MediaSlotManager from '../components/MediaSlotManager';
import CardDetailPageEditor from './CardDetailPageEditor';

const DEFAULT_CARD_FORM = {
  card_type: 'standard',
  title: '',
  slug: '',
  subtitle: '',
  short_description: '',
  full_description: '',
  badge: '',
  item_date: '',
  start_time: '',
  end_time: '',
  venue: '',
  action_type: 'none',
  action_label: '',
  action_url: '',
  action_target_section_id: '',
  detail_page_enabled: false,
  image_external_url: '',
  image_alt: '',
  metadataText: '',
  is_visible: true,
};

function metadataToLines(meta) {
  if (!meta || typeof meta !== 'object') return '';
  return Object.entries(meta)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n');
}

function linesToMetadata(text) {
  const out = {};
  for (const line of String(text || '').split('\n')) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key && val) out[key] = val;
  }
  return out;
}

function CardItemModal({
  open,
  card,
  pageId,
  sectionId,
  pageSections,
  role,
  onClose,
  onSaved,
  onMediaUpdated,
}) {
  const [form, setForm] = useState(DEFAULT_CARD_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (card) {
      setForm({
        card_type: card.card_type || 'standard',
        title: card.title || '',
        slug: card.slug || '',
        subtitle: card.subtitle || '',
        short_description: card.short_description || '',
        full_description: card.full_description || '',
        badge: card.badge || '',
        item_date: card.item_date ? String(card.item_date).slice(0, 10) : '',
        start_time: card.start_time ? String(card.start_time).slice(0, 5) : '',
        end_time: card.end_time ? String(card.end_time).slice(0, 5) : '',
        venue: card.venue || '',
        action_type: card.action_type || 'none',
        action_label: card.action_label || '',
        action_url: card.action_url || '',
        action_target_section_id: card.action_target_section_id || '',
        detail_page_enabled: Boolean(card.detail_page_enabled),
        image_external_url: card.image_external_url || '',
        image_alt: card.image_alt || '',
        metadataText: metadataToLines(card.metadata),
        is_visible: card.is_visible !== false,
      });
      setSlugTouched(Boolean(card.slug));
    } else {
      setForm(DEFAULT_CARD_FORM);
      setSlugTouched(false);
    }
  }, [open, card]);

  const handleTitleChange = (val) => {
    setForm((prev) => ({
      ...prev,
      title: val,
      slug: !slugTouched ? slugifyBuilderText(val) : prev.slug,
    }));
  };

  const handleDetailToggle = (checked) => {
    setForm((prev) => ({
      ...prev,
      detail_page_enabled: checked,
      slug: checked && !prev.slug ? slugifyBuilderText(prev.title) : prev.slug,
      action_type:
        checked && prev.action_type === 'none'
          ? 'detail_page'
          : !checked && prev.action_type === 'detail_page'
          ? 'none'
          : prev.action_type,
      action_label:
        checked && !prev.action_label ? 'View Details' : prev.action_label,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const payload = {
      card_type: form.card_type,
      title: form.title,
      slug: form.slug || null,
      subtitle: form.subtitle,
      short_description: form.short_description,
      full_description: form.full_description,
      badge: form.badge,
      item_date: form.item_date || null,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      venue: form.venue,
      action_type: form.action_type,
      action_label: form.action_label,
      action_url: form.action_url,
      action_target_section_id: form.action_target_section_id || null,
      detail_page_enabled: form.detail_page_enabled,
      image_external_url: form.image_external_url,
      image_alt: form.image_alt,
      metadata: linesToMetadata(form.metadataText),
      is_visible: form.is_visible,
    };

    const res = card
      ? await updateAdminSectionItem(card.id, payload)
      : await createAdminSectionItem(pageId, sectionId, payload);

    setSaving(false);
    if (res.error) {
      setError(res.error.message || 'Unable to save card.');
      return;
    }
    onSaved(res.data, !card);
  };

  return (
    <AdminDialog
      open={open}
      onClose={onClose}
      scrollableBody={false}
      title={card ? `Edit Card: ${card.title}` : 'Add Card to Collection'}
      subtitle="Configure card content, action behavior, and optional individual detail page."
      maxWidthClass="w-full max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error && <AdminAlert variant="error" message={error} />}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Card Title <span className="text-[#E6177C]">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Card Type
              </label>
              <select
                value={form.card_type}
                onChange={(e) => setForm((p) => ({ ...p, card_type: e.target.value }))}
                className="datara-admin-select"
              >
                {CARD_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Subtitle
              </label>
              <input
                type="text"
                maxLength={255}
                value={form.subtitle}
                onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Badge / Category Label
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.badge}
                onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
                placeholder="e.g. Track, Workshop, Day 1"
                className="datara-admin-input"
              />
            </div>
          </div>

          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Short Description
            </label>
            <textarea
              rows={2}
              value={form.short_description}
              onChange={(e) => setForm((p) => ({ ...p, short_description: e.target.value }))}
              className="datara-admin-input"
            />
          </div>

          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Full Description
            </label>
            <textarea
              rows={3}
              value={form.full_description}
              onChange={(e) => setForm((p) => ({ ...p, full_description: e.target.value }))}
              className="datara-admin-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Date
              </label>
              <input
                type="date"
                value={form.item_date}
                onChange={(e) => setForm((p) => ({ ...p, item_date: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Start Time (IST)
              </label>
              <input
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((p) => ({ ...p, start_time: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                End Time (IST)
              </label>
              <input
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((p) => ({ ...p, end_time: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Venue
              </label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm((p) => ({ ...p, venue: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
          </div>

          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Additional Metadata Tags (Key: Value per line)
            </label>
            <textarea
              rows={2}
              value={form.metadataText}
              placeholder="Team Size: Up to 4&#10;Prize: Rs. 10,000"
              onChange={(e) => setForm((p) => ({ ...p, metadataText: e.target.value }))}
              className="datara-admin-input"
            />
          </div>

          {/* Individual Detail Page Switch */}
          <div className="rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-4 space-y-3">
            <label className="flex items-center gap-2.5 text-sm font-extrabold da-text cursor-pointer">
              <input
                type="checkbox"
                checked={form.detail_page_enabled}
                onChange={(e) => handleDetailToggle(e.target.checked)}
                className="h-4 w-4 accent-[#5E1A93]"
              />
              Enable Individual Detail Page (ON / OFF)
            </label>
            <p className="da-muted text-xs">
              When ON, this card gets its own customizable detail route and section editor.
            </p>
            {form.detail_page_enabled && (
              <div>
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Detail Page URL Slug <span className="text-[#E6177C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((p) => ({ ...p, slug: slugifyBuilderText(e.target.value) }));
                  }}
                  placeholder="my-card-slug"
                  className="datara-admin-input"
                />
              </div>
            )}
          </div>

          {/* Card Action Config */}
          <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-4">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Card Action Behavior
              </label>
              <select
                value={form.action_type}
                onChange={(e) => setForm((p) => ({ ...p, action_type: e.target.value }))}
                className="datara-admin-select"
              >
                {CARD_ACTION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            {form.action_type !== 'none' && (
              <div>
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Action Button Label
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={form.action_label}
                  onChange={(e) => setForm((p) => ({ ...p, action_label: e.target.value }))}
                  placeholder="View Details"
                  className="datara-admin-input"
                />
              </div>
            )}
            {(form.action_type === 'external_url' || form.action_type === 'registration_url') && (
              <div className="sm:col-span-2">
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Destination URL (https://...)
                </label>
                <input
                  type="url"
                  value={form.action_url}
                  onChange={(e) => setForm((p) => ({ ...p, action_url: e.target.value }))}
                  className="datara-admin-input"
                />
              </div>
            )}
            {form.action_type === 'section_link' && (
              <div className="sm:col-span-2">
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Target Page Section
                </label>
                <select
                  value={form.action_target_section_id}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, action_target_section_id: e.target.value }))
                  }
                  className="datara-admin-select"
                >
                  <option value="">Select section...</option>
                  {(pageSections || []).map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.heading || sec.section_type}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Image fields + MediaSlotManager when card exists */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Card Image External URL (Optional)
              </label>
              <input
                type="url"
                value={form.image_external_url}
                onChange={(e) => setForm((p) => ({ ...p, image_external_url: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Image Alt Text
              </label>
              <input
                type="text"
                value={form.image_alt}
                onChange={(e) => setForm((p) => ({ ...p, image_alt: e.target.value }))}
                className="datara-admin-input"
              />
            </div>
          </div>

          {card?.id ? (
            <MediaSlotManager
              entityType="event_section_item"
              entityId={card.id}
              slot="image"
              label="Card Poster / Image (Staging Upload &rarr; Promote)"
              bucketColumn="image_bucket"
              pathColumn="image_path"
              externalUrlColumn="image_external_url"
              record={card}
              role={role}
              onUpdated={onMediaUpdated}
            />
          ) : (
            <p className="da-muted text-xs">
              Save the card first to upload a poster/image through Media Staging.
            </p>
          )}
        </div>

        <div className="da-divider flex items-center justify-end gap-3 border-t px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="da-btn-secondary min-h-[40px] rounded px-4 py-2 text-xs font-bold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="da-btn-primary datara-mono-label min-h-[40px] rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider disabled:opacity-50"
          >
            {saving ? 'Saving...' : card ? 'Save Card Draft' : 'Create Card'}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

/**
 * Source-backed Technical Pre-Events competition manager embedded inside
 * the Event Builder so admins manage competitions inside Event Builder.
 */
function InlineTechnicalPreEventsManager({ eventId, role }) {
  const entityConfig = CONTENT_ENTITIES['technical-pre-events'];
  const [rows, setRows] = useState([]);
  const [eventsLookup, setEventsLookup] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [formModal, setFormModal] = useState({ open: false, record: null });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, record: null, busy: false });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    const [compRes, evRes] = await Promise.all([
      listAdminTechnicalPreEvents({ limit: 100 }),
      listAdminEvents({ limit: 100 }),
    ]);
    setLoading(false);
    if (compRes.error) {
      setError(compRes.error.message || 'Unable to load competitions.');
      return;
    }
    const allComps = compRes.data || [];
    setRows(
      eventId
        ? allComps.filter((c) => !c.parent_event_id || c.parent_event_id === eventId)
        : allComps
    );
    if (!evRes.error) setEventsLookup(evRes.data || []);
  }, [eventId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmDelete = async () => {
    if (!deleteDialog.record) return;
    setDeleteDialog((p) => ({ ...p, busy: true }));
    const res = await deleteAdminTechnicalPreEvent(deleteDialog.record.id);
    setDeleteDialog({ open: false, record: null, busy: false });
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setToast({ variant: 'success', message: 'Competition deleted.' });
      loadData();
    }
  };

  return (
    <div className="space-y-4">
      <div className="da-inset rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="da-accent text-[11px] font-extrabold uppercase tracking-wider">
            Source-Backed Collection &middot; datara_technical_pre_events
          </span>
          <p className="da-text mt-0.5 text-sm font-bold">
            Technical Pre-Event Competitions ({rows.length})
          </p>
          <p className="da-muted text-xs">
            Existing competition records are preserved and rendered directly inside this collection.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={loadData}
            className="da-btn-secondary inline-flex min-h-[36px] items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setFormModal({ open: true, record: null })}
            className="da-btn-primary datara-mono-label inline-flex min-h-[36px] items-center gap-1.5 rounded px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Competition
          </button>
        </div>
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}
      {error && <AdminAlert variant="error" message={error} />}

      {loading ? (
        <p className="da-muted text-xs">Loading competitions...</p>
      ) : rows.length === 0 ? (
        <p className="da-muted text-xs">No competitions linked to this event yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((comp) => (
            <li
              key={comp.id}
              className="da-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="da-text font-bold text-sm">{comp.title}</span>
                  <AdminStatusBadge value={comp.status} />
                </div>
                <p className="da-muted text-xs">
                  /datara/events/technical-pre-events/{comp.slug}
                  {comp.competition_type ? ` · ${comp.competition_type}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFormModal({ open: true, record: comp })}
                  className="da-btn-secondary inline-flex min-h-[34px] items-center gap-1 rounded px-2.5 py-1 text-xs font-bold"
                >
                  <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteDialog({ open: true, record: comp, busy: false })}
                  className="da-btn-danger inline-flex min-h-[34px] items-center gap-1 rounded border px-2.5 py-1 text-xs font-bold"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AdminDialog
        open={formModal.open}
        onClose={() => setFormModal({ open: false, record: null })}
        scrollableBody={false}
        title={formModal.record ? `Edit Competition: ${formModal.record.title}` : 'Create Competition'}
        subtitle="Managed via the Technical Pre-Events module directly from Event Builder."
        maxWidthClass="w-full max-w-3xl"
      >
        {formModal.open && (
          <AdminContentForm
            key={formModal.record?.id || 'new-tech-comp'}
            entityConfig={entityConfig}
            record={formModal.record}
            lookups={{ events: eventsLookup, awardCategories: [] }}
            role={role}
            onSaved={() => {
              setFormModal({ open: false, record: null });
              setToast({ variant: 'success', message: 'Competition saved.' });
              loadData();
            }}
            onMediaUpdated={loadData}
            onCancel={() => setFormModal({ open: false, record: null })}
          />
        )}
      </AdminDialog>

      <ConfirmDialog
        open={deleteDialog.open}
        title="Delete Competition?"
        message={`Delete "${deleteDialog.record?.title || ''}"?`}
        confirmLabel="Delete Permanently"
        busy={deleteDialog.busy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialog({ open: false, record: null, busy: false })}
      />
    </div>
  );
}

/**
 * Level 2 Editor inside Event Builder: manages Card Collection configuration
 * (layout, columns, ratio, alignment, sorting, source mode) + ordered cards +
 * gateway into Level 3 CardDetailPageEditor.
 */
export default function CardCollectionManager({
  pageId,
  eventId,
  eventSlug,
  section,
  pageSections,
  items,
  detailSections,
  customMedia = [],
  role,
  onReload,
}) {
  const [subTab, setSubTab] = useState('cards'); // 'cards' | 'layout'
  const [layout, setLayout] = useState(section?.layout_config || {});
  const [sourceCfg, setSourceCfg] = useState(section?.source_config || {});
  const [heading, setHeading] = useState(section?.heading || '');
  const [eyebrow, setEyebrow] = useState(section?.eyebrow || '');
  const [subheading, setSubheading] = useState(section?.subheading || '');
  const [content, setContent] = useState(section?.content || '');
  const [savingLayout, setSavingLayout] = useState(false);

  const [cardModal, setCardModal] = useState({ open: false, card: null });
  const [detailItemId, setDetailItemId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [draggedId, setDraggedId] = useState('');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    setLayout(section?.layout_config || {});
    setSourceCfg(section?.source_config || {});
    setHeading(section?.heading || '');
    setEyebrow(section?.eyebrow || '');
    setSubheading(section?.subheading || '');
    setContent(section?.content || '');
  }, [section]);

  const orderedCards = useMemo(
    () =>
      (items || [])
        .filter((i) => i.section_id === section?.id)
        .slice()
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)),
    [items, section?.id]
  );

  const activeDetailItem = orderedCards.find((c) => c.id === detailItemId) || null;
  if (activeDetailItem) {
    return (
      <CardDetailPageEditor
        pageId={pageId}
        item={activeDetailItem}
        eventSlug={eventSlug}
        detailSections={detailSections}
        customMedia={customMedia}
        role={role}
        onReload={onReload}
        onBack={() => setDetailItemId('')}
      />
    );
  }

  const isSourceMode = sourceCfg?.mode === 'source';

  const handleSaveCollectionSettings = async (e) => {
    e.preventDefault();
    setSavingLayout(true);
    const res = await updateAdminPageSection(section.id, {
      eyebrow,
      heading,
      subheading,
      content,
      layout_config: layout,
      source_config: sourceCfg,
    });
    setSavingLayout(false);
    if (res.error) {
      setToast({ variant: 'error', message: res.error.message });
    } else {
      setToast({ variant: 'success', message: 'Collection configuration saved.' });
      await onReload({ silent: true });
    }
  };

  const handleMoveCard = async (index, delta) => {
    const next = index + delta;
    if (next < 0 || next >= orderedCards.length) return;
    const copy = orderedCards.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    setBusyId(moved.id);
    const res = await reorderAdminSectionItems(
      section.id,
      copy.map((c) => c.id)
    );
    setBusyId('');
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await onReload({ silent: true });
  };

  const handleDropCard = async (targetIdx) => {
    if (!draggedId) return;
    const fromIdx = orderedCards.findIndex((c) => c.id === draggedId);
    setDraggedId('');
    if (fromIdx < 0 || fromIdx === targetIdx) return;
    const copy = orderedCards.slice();
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(targetIdx, 0, moved);
    const res = await reorderAdminSectionItems(
      section.id,
      copy.map((c) => c.id)
    );
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await onReload({ silent: true });
  };

  const handleToggleVisible = async (card) => {
    setBusyId(card.id);
    const res = await updateAdminSectionItem(card.id, { is_visible: card.is_visible === false });
    setBusyId('');
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await onReload({ silent: true });
  };

  const handleDuplicate = async (card) => {
    setBusyId(card.id);
    const res = await duplicateAdminSectionItem(card.id, orderedCards.length);
    setBusyId('');
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else {
      setToast({ variant: 'success', message: `Duplicated "${card.title}".` });
      await onReload({ silent: true });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteAdminSectionItem(deleteTarget.id);
    setBusyId('');
    setDeleteTarget(null);
    if (res.error) setToast({ variant: 'error', message: res.error.message });
    else await onReload({ silent: true });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--da-border)] pb-3">
        <div>
          <span className="da-accent text-[11px] font-extrabold uppercase tracking-wider">
            Card Collection Builder
          </span>
          <h4 className="datara-heading da-text text-base font-extrabold">
            {heading || 'Card Collection'}
          </h4>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('cards')}
            className={
              subTab === 'cards'
                ? 'da-btn-primary rounded px-3 py-1.5 text-xs font-extrabold'
                : 'da-btn-secondary rounded px-3 py-1.5 text-xs font-bold'
            }
          >
            {isSourceMode ? 'Source Records' : `Cards (${orderedCards.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('layout')}
            className={
              subTab === 'layout'
                ? 'da-btn-primary rounded px-3 py-1.5 text-xs font-extrabold'
                : 'da-btn-secondary rounded px-3 py-1.5 text-xs font-bold'
            }
          >
            Collection Settings &amp; Layout
          </button>
        </div>
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      {subTab === 'layout' ? (
        <form onSubmit={handleSaveCollectionSettings} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Eyebrow Label
              </label>
              <input
                type="text"
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Collection Heading
              </label>
              <input
                type="text"
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Subheading
              </label>
              <input
                type="text"
                value={subheading}
                onChange={(e) => setSubheading(e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Intro Description
              </label>
              <textarea
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="datara-admin-input"
              />
            </div>
          </div>

          <div className="rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Collection Mode
                </label>
                <select
                  value={sourceCfg.mode || 'custom'}
                  onChange={(e) => setSourceCfg((p) => ({ ...p, mode: e.target.value }))}
                  className="datara-admin-select"
                >
                  <option value="custom">Custom Builder Cards</option>
                  <option value="source">Source-Backed DATARA Module</option>
                </select>
              </div>
              {sourceCfg.mode === 'source' && (
                <div>
                  <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                    Source Module
                  </label>
                  <select
                    value={sourceCfg.sourceType || 'technical_pre_events'}
                    onChange={(e) =>
                      setSourceCfg((p) => ({ ...p, sourceType: e.target.value }))
                    }
                    className="datara-admin-select"
                  >
                    {SOURCE_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Card Layout
              </label>
              <select
                value={layout.cardLayout || 'poster'}
                onChange={(e) => setLayout((p) => ({ ...p, cardLayout: e.target.value }))}
                className="datara-admin-select"
              >
                {CARD_LAYOUT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Desktop Columns
              </label>
              <select
                value={String(layout.columns || 3)}
                onChange={(e) => setLayout((p) => ({ ...p, columns: Number(e.target.value) }))}
                className="datara-admin-select"
              >
                {CARD_COLUMN_OPTIONS.map((opt) => (
                  <option key={opt.value} value={String(opt.value)}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Image Aspect Ratio
              </label>
              <select
                value={layout.imageRatio || '16/9'}
                onChange={(e) => setLayout((p) => ({ ...p, imageRatio: e.target.value }))}
                className="datara-admin-select"
              >
                {IMAGE_RATIO_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Image Placement
              </label>
              <select
                value={layout.imagePlacement || 'top'}
                onChange={(e) => setLayout((p) => ({ ...p, imagePlacement: e.target.value }))}
                className="datara-admin-select"
              >
                {IMAGE_PLACEMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Default Card Order
              </label>
              <select
                value={layout.defaultSort || 'manual'}
                onChange={(e) => setLayout((p) => ({ ...p, defaultSort: e.target.value }))}
                className="datara-admin-select"
              >
                {CARD_SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Row Alignment
              </label>
              <select
                value={layout.cardAlignment || 'center'}
                onChange={(e) => setLayout((p) => ({ ...p, cardAlignment: e.target.value }))}
                className="datara-admin-select"
              >
                {CARD_ALIGNMENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-bold da-text cursor-pointer">
              <input
                type="checkbox"
                checked={layout.equalHeight !== false}
                onChange={(e) => setLayout((p) => ({ ...p, equalHeight: e.target.checked }))}
                className="h-4 w-4 accent-[#5E1A93]"
              />
              Equal-height cards per row
            </label>
            <label className="flex items-center gap-2 text-xs font-bold da-text cursor-pointer">
              <input
                type="checkbox"
                checked={layout.showBadge !== false}
                onChange={(e) => setLayout((p) => ({ ...p, showBadge: e.target.checked }))}
                className="h-4 w-4 accent-[#5E1A93]"
              />
              Show card badge
            </label>
            <label className="flex items-center gap-2 text-xs font-bold da-text cursor-pointer">
              <input
                type="checkbox"
                checked={layout.showAction !== false}
                onChange={(e) => setLayout((p) => ({ ...p, showAction: e.target.checked }))}
                className="h-4 w-4 accent-[#5E1A93]"
              />
              Show card actions
            </label>
          </div>

          <div className="flex justify-end border-t border-[var(--da-border)] pt-3">
            <button
              type="submit"
              disabled={savingLayout}
              className="da-btn-primary datara-mono-label inline-flex min-h-[40px] items-center gap-2 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {savingLayout ? 'Saving...' : 'Save Collection Settings'}
            </button>
          </div>
        </form>
      ) : isSourceMode ? (
        sourceCfg.sourceType === 'technical_pre_events' ? (
          <InlineTechnicalPreEventsManager eventId={eventId} role={role} />
        ) : (
          <div className="da-inset rounded-lg border p-4 space-y-2 text-xs">
            <p className="da-text font-bold">
              Linked to DATARA module: <code>{sourceCfg.sourceType}</code>
            </p>
            <p className="da-muted">
              Public items are loaded dynamically from that existing DATARA content module without duplicating records.
            </p>
            <Link
              to={`/datara/admin/content/${
                sourceCfg.sourceType === 'award_categories'
                  ? 'award-categories'
                  : sourceCfg.sourceType
              }`}
              className="da-accent inline-flex items-center gap-1 font-extrabold hover:underline"
            >
              Manage Source Records
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="da-muted text-xs">
              Order cards independently using drag-and-drop or Up/Down buttons. Cards with Individual Detail Page ON can manage their own nested sections.
            </p>
            <button
              type="button"
              onClick={() => setCardModal({ open: true, card: null })}
              className="da-btn-primary datara-mono-label inline-flex min-h-[38px] items-center gap-1.5 rounded px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Card
            </button>
          </div>

          {orderedCards.length === 0 ? (
            <div className="da-inset rounded-lg border p-5 text-center text-xs da-muted">
              No cards added to this collection yet. Click &ldquo;Add Card&rdquo; to create your first card.
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Collection cards">
              {orderedCards.map((card, idx) => (
                <li
                  key={card.id}
                  draggable
                  onDragStart={() => setDraggedId(card.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCard(idx)}
                  className="da-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-3.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GripVertical className="h-4 w-4 shrink-0 da-muted cursor-grab" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="da-text font-bold text-sm truncate">{card.title}</span>
                        {card.badge && (
                          <span className="da-subtle-pill rounded px-2 py-0.5 text-[10px] font-bold">
                            {card.badge}
                          </span>
                        )}
                        {card.detail_page_enabled && (
                          <span className="rounded bg-[#FFE02E] px-2 py-0.5 text-[10px] font-extrabold text-[#170C2B]">
                            Detail Page ON
                          </span>
                        )}
                      </div>
                      <p className="da-muted text-xs truncate">
                        Action: {card.action_type}
                        {card.slug ? ` · /${card.slug}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0 || busyId === card.id}
                      onClick={() => handleMoveCard(idx, -1)}
                      aria-label={`Move card ${card.title} up`}
                      className="da-btn-secondary rounded p-1.5 disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedCards.length - 1 || busyId === card.id}
                      onClick={() => handleMoveCard(idx, 1)}
                      aria-label={`Move card ${card.title} down`}
                      className="da-btn-secondary rounded p-1.5 disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === card.id}
                      onClick={() => handleToggleVisible(card)}
                      aria-label={card.is_visible === false ? `Show card ${card.title}` : `Hide card ${card.title}`}
                      className="da-btn-secondary rounded p-1.5"
                    >
                      {card.is_visible === false ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    {card.detail_page_enabled && (
                      <button
                        type="button"
                        onClick={() => setDetailItemId(card.id)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[var(--da-border)] bg-[#5E1A93] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#E6177C]"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        Detail Page
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setCardModal({ open: true, card })}
                      className="da-btn-secondary inline-flex min-h-[32px] items-center gap-1 rounded px-2.5 py-1 text-xs font-bold"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === card.id}
                      onClick={() => handleDuplicate(card)}
                      aria-label={`Duplicate card ${card.title}`}
                      className="da-btn-secondary rounded p-1.5"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === card.id}
                      onClick={() => setDeleteTarget(card)}
                      aria-label={`Delete card ${card.title}`}
                      className="da-btn-danger rounded border p-1.5"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <CardItemModal
        open={cardModal.open}
        card={cardModal.card}
        pageId={pageId}
        sectionId={section?.id}
        pageSections={pageSections}
        role={role}
        onClose={() => setCardModal({ open: false, card: null })}
        onSaved={async () => {
          setCardModal({ open: false, card: null });
          setToast({ variant: 'success', message: 'Card draft saved.' });
          await onReload({ silent: true });
        }}
        onMediaUpdated={async (updated) => {
          if (updated && cardModal.card) {
            setCardModal((prev) => ({
              open: true,
              card: { ...prev.card, ...updated },
            }));
          }
          await onReload({ silent: true });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Card?"
        message={`Remove "${deleteTarget?.title || ''}" and any of its detail page sections?`}
        confirmLabel="Delete Card"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
