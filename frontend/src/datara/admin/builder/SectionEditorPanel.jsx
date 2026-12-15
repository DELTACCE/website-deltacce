import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import {
  getSectionMeta,
  SOURCE_TYPE_OPTIONS,
} from '../../builder/builderSchema';
import {
  CUSTOM_MEDIA_ARRAY_BY_TYPE,
  deleteBuilderCustomMediaRow,
  syncSectionCustomMediaEntries,
} from '../../../services/eventBuilderApi';
import { deleteDataraMedia } from '../../../services/dataraMediaApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import { AdminAlert, ConfirmDialog } from '../components/AdminUiPrimitives';
import CustomMediaSlotField from '../components/CustomMediaSlotField';
import MediaSlotManager from '../components/MediaSlotManager';

function createStableCustomItemKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function KeyListEditor({
  label,
  items,
  onChange,
  fields,
  addLabel,
  stableId = false,
  onRequestRemove = null,
  renderRowFooter = null,
}) {
  const safeItems = Array.isArray(items) ? items : [];

  const handleFieldChange = (idx, key, val) => {
    const next = safeItems.map((row, i) => (i === idx ? { ...row, [key]: val } : row));
    onChange(next);
  };

  const handleAdd = () => {
    const empty = stableId ? { id: createStableCustomItemKey() } : {};
    for (const f of fields) empty[f.key] = '';
    onChange([...safeItems, empty]);
  };

  const handleRemove = (row, idx) => {
    if (typeof onRequestRemove === 'function') {
      onRequestRemove(row, idx, () => onChange(safeItems.filter((_, i) => i !== idx)));
      return;
    }
    onChange(safeItems.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="da-muted text-xs font-extrabold uppercase tracking-wider">
          {label}
        </span>
        <button
          type="button"
          onClick={handleAdd}
          className="da-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-bold"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {addLabel || 'Add Row'}
        </button>
      </div>
      {safeItems.length === 0 ? (
        <p className="da-muted text-xs">No entries added yet.</p>
      ) : (
        <div className="space-y-2.5">
          {safeItems.map((row, idx) => (
            <div
              key={row.id || idx}
              className="da-card relative space-y-3 rounded border p-3"
            >
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleRemove(row, idx)}
                  aria-label={`Remove ${label} item ${idx + 1}`}
                  className="da-btn-danger inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Remove
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.map((f) => (
                  <div key={f.key} className={f.fullWidth ? 'sm:col-span-2' : ''}>
                    <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                      {f.label}
                    </label>
                    {f.textarea ? (
                      <textarea
                        rows={2}
                        value={row[f.key] || ''}
                        onChange={(e) => handleFieldChange(idx, f.key, e.target.value)}
                        className="datara-admin-input"
                      />
                    ) : (
                      <input
                        type={f.type || 'text'}
                        value={row[f.key] || ''}
                        onChange={(e) => handleFieldChange(idx, f.key, e.target.value)}
                        placeholder={f.placeholder || ''}
                        className="datara-admin-input"
                      />
                    )}
                  </div>
                ))}
              </div>
              {typeof renderRowFooter === 'function' ? renderRowFooter(row, idx) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StringListEditor({ label, items, onChange, placeholder }) {
  const textValue = Array.isArray(items) ? items.join('\n') : '';
  return (
    <div>
      <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
        {label} (one per line)
      </label>
      <textarea
        rows={4}
        value={textValue}
        placeholder={placeholder}
        onChange={(e) =>
          onChange(
            e.target.value
              .split('\n')
              .map((line) => line.trim())
              .filter((line, idx, arr) => line !== '' || idx < arr.length - 1)
          )
        }
        className="datara-admin-input"
      />
    </div>
  );
}

/**
 * Contextual form for editing either a parent Page Section or a Card Detail Section.
 * Hides irrelevant fields based on `section.section_type` and never requires raw JSON.
 */
export default function SectionEditorPanel({
  section,
  pageId = null,
  customMedia = [],
  role,
  isDetailSection = false,
  onSave,
  onMediaUpdated,
}) {
  const [eyebrow, setEyebrow] = useState('');
  const [heading, setHeading] = useState('');
  const [subheading, setSubheading] = useState('');
  const [content, setContent] = useState('');
  const [mediaAlt, setMediaAlt] = useState('');
  const [mediaExternalUrl, setMediaExternalUrl] = useState('');
  const [landscapeExternalUrl, setLandscapeExternalUrl] = useState('');
  const [landscapeAlt, setLandscapeAlt] = useState('');
  const [portraitExternalUrl, setPortraitExternalUrl] = useState('');
  const [portraitAlt, setPortraitAlt] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [layoutConfig, setLayoutConfig] = useState({});
  const [sourceConfig, setSourceConfig] = useState({});
  const [sectionData, setSectionData] = useState({});

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [removeMediaConfirm, setRemoveMediaConfirm] = useState(null);

  useEffect(() => {
    if (!section) return;
    setEyebrow(section.eyebrow || '');
    setHeading(section.heading || '');
    setSubheading(section.subheading || '');
    setContent(section.content || '');
    setMediaAlt(section.media_alt || '');
    setMediaExternalUrl(section.media_external_url || '');
    setLandscapeExternalUrl(section.landscape_banner_external_url || '');
    setLandscapeAlt(section.landscape_banner_alt || '');
    setPortraitExternalUrl(section.portrait_banner_external_url || '');
    setPortraitAlt(section.portrait_banner_alt || '');
    setIsVisible(section.is_visible !== false);
    setLayoutConfig(section.layout_config || {});
    setSourceConfig(section.source_config || {});
    const rawData = section.section_data || {};
    const customSpec = CUSTOM_MEDIA_ARRAY_BY_TYPE[section.section_type];
    if (customSpec && Array.isArray(rawData[customSpec.arrayKey])) {
      setSectionData({
        ...rawData,
        [customSpec.arrayKey]: rawData[customSpec.arrayKey].map((entry) =>
          entry && typeof entry === 'object' && !entry.id
            ? { ...entry, id: createStableCustomItemKey() }
            : entry
        ),
      });
    } else {
      setSectionData(rawData);
    }
    setFeedback(null);
  }, [section]);

  if (!section) return null;

  const meta = getSectionMeta(section.section_type);
  const canEdit = hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_CREATE_DRAFT);
  const canManageMedia = hasDataraPermission(role, DATARA_PERMISSIONS.MEDIA_MANAGE);
  const entityType = isDetailSection ? 'event_item_section' : 'event_section';
  const type = section.section_type;
  const resolvedPageId = pageId || section.page_id || null;

  const customMediaRowsForSection = (customMedia || []).filter((cm) =>
    isDetailSection
      ? cm.parent_scope === 'event_item_section' && cm.item_section_id === section.id
      : cm.parent_scope === 'event_section' && cm.section_id === section.id
  );

  const customMediaByKeySlot = new Map();
  for (const cm of customMediaRowsForSection) {
    if (cm.item_key && cm.slot) {
      customMediaByKeySlot.set(`${cm.item_key}::${cm.slot}`, cm);
    }
  }

  const customSpec = CUSTOM_MEDIA_ARRAY_BY_TYPE[type] || null;
  const activeCustomKeys = new Set(
    customSpec && Array.isArray(sectionData[customSpec.arrayKey])
      ? sectionData[customSpec.arrayKey].map((entry) => entry?.id).filter(Boolean)
      : []
  );
  const orphanedCustomMediaRows =
    customSpec && sourceConfig?.mode === 'custom'
      ? customMediaRowsForSection.filter(
          (cm) =>
            cm.media_bucket &&
            cm.media_path &&
            !activeCustomKeys.has(cm.item_key)
        )
      : [];

  const updateData = (key, val) => setSectionData((prev) => ({ ...prev, [key]: val }));
  const updateLayout = (key, val) => setLayoutConfig((prev) => ({ ...prev, [key]: val }));
  const updateSource = (key, val) => setSourceConfig((prev) => ({ ...prev, [key]: val }));

  const buildSavePayload = (nextSectionData = sectionData) => {
    const payload = {
      eyebrow,
      heading,
      subheading,
      content,
      is_visible: isVisible,
      layout_config: layoutConfig,
      source_config: sourceConfig,
      section_data: nextSectionData,
    };

    if ((meta.supportsMediaSlots || []).includes('media')) {
      payload.media_alt = mediaAlt;
      payload.media_external_url = mediaExternalUrl;
    }
    if (!isDetailSection && (meta.supportsMediaSlots || []).includes('landscape_banner')) {
      payload.landscape_banner_external_url = landscapeExternalUrl;
      payload.landscape_banner_alt = landscapeAlt;
    }
    if (!isDetailSection && (meta.supportsMediaSlots || []).includes('portrait_banner')) {
      payload.portrait_banner_external_url = portraitExternalUrl;
      payload.portrait_banner_alt = portraitAlt;
    }
    return payload;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canEdit) return;
    setSaving(true);
    setFeedback(null);

    const payload = buildSavePayload(sectionData);
    const res = await onSave(section.id, payload);
    if (!res?.error && resolvedPageId && CUSTOM_MEDIA_ARRAY_BY_TYPE[type] && sourceConfig?.mode === 'custom') {
      await syncSectionCustomMediaEntries({
        pageId: resolvedPageId,
        parentScope: isDetailSection ? 'event_item_section' : 'event_section',
        sectionId: isDetailSection ? null : section.id,
        itemSectionId: isDetailSection ? section.id : null,
        sectionType: type,
        sectionData,
      });
      onMediaUpdated?.();
    }
    setSaving(false);
    if (res?.error) {
      setFeedback({ variant: 'error', message: res.error.message || 'Unable to save section.' });
    } else {
      setFeedback({ variant: 'success', message: 'Section draft saved.' });
    }
  };

  const handleRequestRemoveCustomRow = (row, idx, proceedDirectRemove) => {
    if (!customSpec || !row?.id) {
      proceedDirectRemove();
      return;
    }

    const attachedSlots = customSpec.slots
      .map((s) => customMediaByKeySlot.get(`${row.id}::${s.slot}`))
      .filter((cm) => cm && cm.media_bucket && cm.media_path);

    if (attachedSlots.length === 0) {
      proceedDirectRemove();
      return;
    }

    const entryTitle =
      row.name || row.stageName || row.title || row.caption || `Item ${idx + 1}`;
    setRemoveMediaConfirm({
      mode: 'row',
      entryTitle,
      rowIndex: idx,
      itemKey: row.id,
      slots: attachedSlots,
      busy: false,
      error: canManageMedia
        ? ''
        : 'Only an Admin or Super Admin can delete attached stored media. Retain this entry or ask an Admin to remove its media first.',
    });
  };

  const handleConfirmMediaRemoval = async () => {
    if (!removeMediaConfirm || !canManageMedia) return;
    setRemoveMediaConfirm((prev) => (prev ? { ...prev, busy: true, error: '' } : prev));

    for (const cm of removeMediaConfirm.slots) {
      const delRes = await deleteDataraMedia({
        entityType: 'builder_custom_media',
        entityId: cm.id,
        slot: cm.slot,
      });
      if (delRes.error) {
        setRemoveMediaConfirm((prev) =>
          prev
            ? {
                ...prev,
                busy: false,
                error: delRes.error.message || `Unable to delete media in slot "${cm.slot}".`,
              }
            : prev
        );
        return;
      }

      const rowDelRes = await deleteBuilderCustomMediaRow(cm.id);
      if (rowDelRes.error) {
        setRemoveMediaConfirm((prev) =>
          prev
            ? {
                ...prev,
                busy: false,
                error: rowDelRes.error.message || `Media file was cleared, but failed removing slot record "${cm.slot}".`,
              }
            : prev
        );
        return;
      }
    }

    if (removeMediaConfirm.mode === 'row' && customSpec) {
      const list = Array.isArray(sectionData[customSpec.arrayKey])
        ? sectionData[customSpec.arrayKey]
        : [];
      const nextList = list.filter((entry, i) =>
        entry?.id ? entry.id !== removeMediaConfirm.itemKey : i !== removeMediaConfirm.rowIndex
      );
      const nextData = { ...sectionData, [customSpec.arrayKey]: nextList };
      setSectionData(nextData);

      const saveRes = await onSave(section.id, buildSavePayload(nextData));
      if (saveRes?.error) {
        setRemoveMediaConfirm((prev) =>
          prev
            ? {
                ...prev,
                busy: false,
                error:
                  saveRes.error.message ||
                  'Attached media was deleted, but saving the updated entry list failed.',
              }
            : prev
        );
        onMediaUpdated?.();
        return;
      }
    }

    onMediaUpdated?.();
    setRemoveMediaConfirm(null);
    setFeedback({
      variant: 'success',
      message: 'Removed custom entry and safely cleared its media references.',
    });
  };

  const renderCustomSlotsForRow = (row) => {
    const spec = CUSTOM_MEDIA_ARRAY_BY_TYPE[type];
    if (!spec || !row?.id) return null;
    return (
      <div className="space-y-2.5 border-t border-[var(--da-border)] pt-2.5">
        {spec.slots.map((s) => (
          <CustomMediaSlotField
            key={`${row.id}-${s.slot}`}
            pageId={resolvedPageId}
            parentScope={isDetailSection ? 'event_item_section' : 'event_section'}
            sectionId={isDetailSection ? null : section.id}
            itemSectionId={isDetailSection ? section.id : null}
            sectionType={type}
            itemKey={row.id}
            slot={s.slot}
            label={s.label}
            altText={s.altKey ? row[s.altKey] || '' : ''}
            customMediaRecord={customMediaByKeySlot.get(`${row.id}::${s.slot}`) || null}
            externalFallbackUrl={row[s.urlKey] || ''}
            role={role}
            onMediaUpdated={onMediaUpdated}
          />
        ))}
      </div>
    );
  };

  const supportsSourceToggle = [
    'schedule',
    'event_details',
    'artists',
    'awards',
    'awardees',
    'gallery',
    'partner_grid',
    'image_carousel',
    'card_collection',
  ].includes(type);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--da-border)] pb-3">
        <div>
          <span className="da-accent text-[11px] font-extrabold uppercase tracking-wider">
            {meta.category} &middot; {meta.label}
          </span>
          <h4 className="datara-heading da-text text-base font-extrabold">
            {heading || meta.label}
          </h4>
          <p className="da-muted text-xs">{meta.description}</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-bold da-text cursor-pointer">
          <input
            type="checkbox"
            checked={isVisible}
            onChange={(e) => setIsVisible(e.target.checked)}
            className="h-4 w-4 accent-[#5B1E84]"
          />
          Visible on page
        </label>
      </div>

      {feedback && (
        <AdminAlert
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
            Eyebrow Label (Editable)
          </label>
          <input
            type="text"
            maxLength={160}
            value={eyebrow}
            onChange={(e) => setEyebrow(e.target.value)}
            placeholder="e.g. Highlights, Guidelines, Day 2..."
            className="datara-admin-input"
          />
        </div>
        <div>
          <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
            Section Heading
          </label>
          <input
            type="text"
            maxLength={255}
            value={heading}
            onChange={(e) => setHeading(e.target.value)}
            placeholder={meta.label}
            className="datara-admin-input"
          />
        </div>
      </div>

      <div>
        <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
          Subheading / Intro Summary
        </label>
        <input
          type="text"
          maxLength={500}
          value={subheading}
          onChange={(e) => setSubheading(e.target.value)}
          className="datara-admin-input"
        />
      </div>

      {['hero', 'rich_text', 'banner', 'image_text', 'text_image', 'quote', 'rules_eligibility', 'prizes', 'important_instructions', 'registration', 'event_details', 'schedule', 'artists', 'awards', 'awardees', 'gallery', 'partner_grid', 'card_collection'].includes(type) && (
        <div>
          <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
            {type === 'quote' ? 'Quote Text' : 'Body / Description'}
          </label>
          <textarea
            rows={type === 'rich_text' ? 5 : 3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="datara-admin-input"
          />
        </div>
      )}

      {supportsSourceToggle && (
        <div className="rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Content Source Mode
              </label>
              <select
                value={sourceConfig.mode || (type === 'card_collection' ? 'custom' : 'source')}
                onChange={(e) => updateSource('mode', e.target.value)}
                className="datara-admin-select"
              >
                <option value="source">Source-Backed (Use Existing DATARA Data)</option>
                <option value="custom">Custom Content (Managed Inside Builder)</option>
              </select>
            </div>
            {sourceConfig.mode === 'source' && type === 'card_collection' && (
              <div>
                <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                  Linked DATARA Module
                </label>
                <select
                  value={sourceConfig.sourceType || 'technical_pre_events'}
                  onChange={(e) => updateSource('sourceType', e.target.value)}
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
          {sourceConfig.mode !== 'custom' &&
            ['schedule', 'gallery', 'card_collection'].includes(type) && (
              <label className="flex items-center gap-2 text-xs font-semibold da-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={sourceConfig.filterByEvent !== false}
                  onChange={(e) => updateSource('filterByEvent', e.target.checked)}
                  className="h-4 w-4 accent-[#5B1E84]"
                />
                Filter records linked to this event (uncheck to include all published records)
              </label>
            )}
        </div>
      )}

      {/* Contextual type-specific structured fields */}
      {type === 'hero' && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5">
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Primary CTA Label
            </label>
            <input
              type="text"
              value={sectionData.primaryCtaLabel || ''}
              onChange={(e) => updateData('primaryCtaLabel', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Primary CTA URL (https://...)
            </label>
            <input
              type="url"
              value={sectionData.primaryCtaUrl || ''}
              onChange={(e) => updateData('primaryCtaUrl', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Secondary CTA Label (Optional)
            </label>
            <input
              type="text"
              value={sectionData.secondaryCtaLabel || ''}
              onChange={(e) => updateData('secondaryCtaLabel', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Secondary CTA URL (https://...)
            </label>
            <input
              type="url"
              value={sectionData.secondaryCtaUrl || ''}
              onChange={(e) => updateData('secondaryCtaUrl', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold da-text cursor-pointer">
            <input
              type="checkbox"
              checked={layoutConfig.showBackLink !== false}
              onChange={(e) => updateLayout('showBackLink', e.target.checked)}
              className="h-4 w-4 accent-[#5B1E84]"
            />
            Show Back Link
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold da-text cursor-pointer">
            <input
              type="checkbox"
              checked={layoutConfig.showStatusBadge !== false}
              onChange={(e) => updateLayout('showStatusBadge', e.target.checked)}
              className="h-4 w-4 accent-[#5B1E84]"
            />
            Show Live Event Status Badge
          </label>
        </div>
      )}

      {type === 'rich_text' && (
        <div>
          <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
            Text Alignment
          </label>
          <select
            value={layoutConfig.alignment || 'left'}
            onChange={(e) => updateLayout('alignment', e.target.value)}
            className="datara-admin-select max-w-xs"
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
          </select>
        </div>
      )}

      {['banner', 'image_text', 'text_image'].includes(type) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              CTA Button Label (Optional)
            </label>
            <input
              type="text"
              value={sectionData.ctaLabel || ''}
              onChange={(e) => updateData('ctaLabel', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              CTA Button URL (https://...)
            </label>
            <input
              type="url"
              value={sectionData.ctaUrl || ''}
              onChange={(e) => updateData('ctaUrl', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          {type === 'banner' && (
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Banner Theme
              </label>
              <select
                value={layoutConfig.tone || 'violet'}
                onChange={(e) => updateLayout('tone', e.target.value)}
                className="datara-admin-select"
              >
                <option value="violet">DATARA Violet</option>
                <option value="yellow">DATARA Yellow</option>
                <option value="magenta">DATARA Magenta</option>
              </select>
            </div>
          )}
          {(type === 'image_text' || type === 'text_image') && (
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Media Aspect Ratio
              </label>
              <select
                value={layoutConfig.imageRatio || '4/3'}
                onChange={(e) => updateLayout('imageRatio', e.target.value)}
                className="datara-admin-select"
              >
                <option value="4/3">4:3 Classic</option>
                <option value="16/9">16:9 Wide</option>
                <option value="3/4">3:4 Portrait</option>
                <option value="1/1">1:1 Square</option>
              </select>
            </div>
          )}
        </div>
      )}

      {type === 'statistics' && (
        <KeyListEditor
          label="Statistic Cards"
          items={sectionData.stats}
          onChange={(next) => updateData('stats', next)}
          addLabel="Add Stat"
          fields={[
            { key: 'value', label: 'Value', placeholder: 'e.g. 24 Hrs' },
            { key: 'label', label: 'Label', placeholder: 'e.g. Build Time' },
            { key: 'note', label: 'Footnote (Optional)', fullWidth: true },
          ]}
        />
      )}

      {type === 'quote' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Quote Author / Attribution
            </label>
            <input
              type="text"
              value={sectionData.author || ''}
              onChange={(e) => updateData('author', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Author Role / Organization
            </label>
            <input
              type="text"
              value={sectionData.role || ''}
              onChange={(e) => updateData('role', e.target.value)}
              className="datara-admin-input"
            />
          </div>
        </div>
      )}

      {type === 'custom_info_cards' && (
        <KeyListEditor
          label="Information Cards"
          items={sectionData.cards}
          onChange={(next) => updateData('cards', next)}
          addLabel="Add Info Card"
          fields={[
            { key: 'badge', label: 'Badge (Optional)' },
            { key: 'title', label: 'Title' },
            { key: 'description', label: 'Description', textarea: true, fullWidth: true },
          ]}
        />
      )}

      {type === 'event_details' && (
        <div className="space-y-3 rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Custom Date Label
              </label>
              <input
                type="text"
                value={sectionData.dateLabel || ''}
                onChange={(e) => updateData('dateLabel', e.target.value)}
                placeholder="Leave blank to inherit from Event"
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Custom Time Label (IST)
              </label>
              <input
                type="text"
                value={sectionData.timeLabel || ''}
                onChange={(e) => updateData('timeLabel', e.target.value)}
                placeholder="e.g. 10:00 AM – 4:00 PM"
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Custom Venue
              </label>
              <input
                type="text"
                value={sectionData.venue || ''}
                onChange={(e) => updateData('venue', e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Team Size
              </label>
              <input
                type="text"
                value={sectionData.teamSize || ''}
                onChange={(e) => updateData('teamSize', e.target.value)}
                placeholder="e.g. Individual or up to 3"
                className="datara-admin-input"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold da-text cursor-pointer">
            <input
              type="checkbox"
              checked={layoutConfig.showCalendarLinks !== false}
              onChange={(e) => updateLayout('showCalendarLinks', e.target.checked)}
              className="h-4 w-4 accent-[#5B1E84]"
            />
            Show Google Calendar / .ics buttons (when event time is confirmed)
          </label>
          <KeyListEditor
            label="Extra Detail Rows"
            items={sectionData.extraFacts}
            onChange={(next) => updateData('extraFacts', next)}
            addLabel="Add Fact"
            fields={[
              { key: 'label', label: 'Label' },
              { key: 'value', label: 'Value' },
            ]}
          />
        </div>
      )}

      {type === 'schedule' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Schedule Entries"
          items={sectionData.entries}
          onChange={(next) => updateData('entries', next)}
          addLabel="Add Entry"
          fields={[
            { key: 'title', label: 'Session Title' },
            { key: 'dateLabel', label: 'Date Label (Optional)', placeholder: '24 January 2027' },
            { key: 'timeLabel', label: 'Time Label (IST)', placeholder: '10:00 AM – 11:30 AM' },
            { key: 'venue', label: 'Venue' },
            { key: 'speaker', label: 'Speaker / Lead' },
            { key: 'description', label: 'Notes', textarea: true, fullWidth: true },
          ]}
        />
      )}

      {type === 'artists' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Artists / Performers"
          items={sectionData.artists}
          onChange={(next) => updateData('artists', next)}
          addLabel="Add Artist"
          stableId
          fields={[
            { key: 'name', label: 'Artist / Stage Name' },
            { key: 'genreOrRole', label: 'Genre / Role' },
            { key: 'dateLabel', label: 'Date Label' },
            { key: 'timeLabel', label: 'Time Slot (IST)' },
            { key: 'venue', label: 'Stage / Venue' },
            { key: 'photoUrl', label: 'External Portrait URL (Optional Fallback)', type: 'url' },
            { key: 'bannerUrl', label: 'External Stage Banner URL (Optional Fallback)', type: 'url', fullWidth: true },
            { key: 'bio', label: 'Bio', textarea: true, fullWidth: true },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'awards' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Award Categories"
          items={sectionData.categories}
          onChange={(next) => updateData('categories', next)}
          addLabel="Add Category"
          stableId
          fields={[
            { key: 'name', label: 'Category Title' },
            { key: 'badgeUrl', label: 'External Badge URL (Optional Fallback)', type: 'url' },
            { key: 'description', label: 'Description', textarea: true, fullWidth: true },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'awardees' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Awardees / Honourees"
          items={sectionData.awardees}
          onChange={(next) => updateData('awardees', next)}
          addLabel="Add Awardee"
          stableId
          fields={[
            { key: 'name', label: 'Recipient Name' },
            { key: 'categoryName', label: 'Award Category' },
            { key: 'designationOrRole', label: 'Designation / Role' },
            { key: 'organization', label: 'Organization' },
            { key: 'photoUrl', label: 'External Portrait URL (Optional Fallback)', type: 'url', fullWidth: true },
            { key: 'achievementSummary', label: 'Achievement Summary', textarea: true, fullWidth: true },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'gallery' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Gallery Images"
          items={sectionData.images}
          onChange={(next) => updateData('images', next)}
          addLabel="Add Gallery Image"
          stableId
          fields={[
            { key: 'title', label: 'Image Title' },
            { key: 'url', label: 'External Image URL (Optional Fallback)', type: 'url' },
            { key: 'alt', label: 'Alt Text' },
            { key: 'caption', label: 'Caption' },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'partner_grid' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Custom Sponsors & Partners"
          items={sectionData.partners}
          onChange={(next) => updateData('partners', next)}
          addLabel="Add Partner"
          stableId
          fields={[
            { key: 'name', label: 'Partner Name' },
            { key: 'category', label: 'Tier / Category' },
            { key: 'logoUrl', label: 'External Logo URL (Optional Fallback)', type: 'url' },
            { key: 'websiteUrl', label: 'Website URL (https://...)', type: 'url' },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'speakers_guests' && (
        <KeyListEditor
          label="Speakers & Guests"
          items={sectionData.speakers}
          onChange={(next) => updateData('speakers', next)}
          addLabel="Add Speaker"
          fields={[
            { key: 'name', label: 'Full Name' },
            { key: 'role', label: 'Role / Title' },
            { key: 'organization', label: 'Organization' },
            { key: 'topic', label: 'Session Topic' },
            { key: 'timeLabel', label: 'Time Slot (Optional)' },
            { key: 'bio', label: 'Short Bio', textarea: true, fullWidth: true },
          ]}
        />
      )}

      {type === 'rules_eligibility' && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Eligibility
              </label>
              <input
                type="text"
                value={sectionData.eligibility || ''}
                onChange={(e) => updateData('eligibility', e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Team Size Requirement
              </label>
              <input
                type="text"
                value={sectionData.teamSize || ''}
                onChange={(e) => updateData('teamSize', e.target.value)}
                className="datara-admin-input"
              />
            </div>
          </div>
          <StringListEditor
            label="Rules Checklist"
            items={sectionData.rules}
            onChange={(next) => updateData('rules', next)}
            placeholder="Bring valid college ID.&#10;No external pre-built templates."
          />
        </div>
      )}

      {type === 'prizes' && (
        <KeyListEditor
          label="Prize Tiers"
          items={sectionData.prizes}
          onChange={(next) => updateData('prizes', next)}
          addLabel="Add Prize"
          fields={[
            { key: 'rank', label: 'Rank / Award', placeholder: 'First Prize' },
            { key: 'reward', label: 'Reward', placeholder: 'Rs. 15,000 + Trophy' },
            { key: 'note', label: 'Additional Perks (Optional)', fullWidth: true },
          ]}
        />
      )}

      {type === 'faqs' && (
        <KeyListEditor
          label="Questions & Answers"
          items={sectionData.items}
          onChange={(next) => updateData('items', next)}
          addLabel="Add FAQ"
          fields={[
            { key: 'question', label: 'Question', fullWidth: true },
            { key: 'answer', label: 'Answer', textarea: true, fullWidth: true },
          ]}
        />
      )}

      {type === 'video' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              External Video URL (https://...)
            </label>
            <input
              type="url"
              value={sectionData.externalVideoUrl || ''}
              onChange={(e) => updateData('externalVideoUrl', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Video Caption
            </label>
            <input
              type="text"
              value={sectionData.caption || ''}
              onChange={(e) => updateData('caption', e.target.value)}
              className="datara-admin-input"
            />
          </div>
        </div>
      )}

      {type === 'image_carousel' && sourceConfig.mode === 'custom' && (
        <KeyListEditor
          label="Carousel Slides"
          items={sectionData.slides}
          onChange={(next) => updateData('slides', next)}
          addLabel="Add Slide"
          stableId
          fields={[
            { key: 'caption', label: 'Caption' },
            { key: 'alt', label: 'Alt Text' },
            { key: 'url', label: 'External Slide URL (Optional Fallback)', type: 'url', fullWidth: true },
          ]}
          onRequestRemove={handleRequestRemoveCustomRow}
          renderRowFooter={renderCustomSlotsForRow}
        />
      )}

      {type === 'registration' && (
        <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-[var(--da-border)] bg-[var(--da-inset)] p-3.5">
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Button Label
            </label>
            <input
              type="text"
              value={sectionData.buttonLabel || ''}
              onChange={(e) => updateData('buttonLabel', e.target.value)}
              placeholder="Register Now"
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Registration URL (or inherit event URL)
            </label>
            <input
              type="url"
              value={sectionData.registrationUrl || ''}
              onChange={(e) => updateData('registrationUrl', e.target.value)}
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Deadline Text
            </label>
            <input
              type="text"
              value={sectionData.deadlineLabel || ''}
              onChange={(e) => updateData('deadlineLabel', e.target.value)}
              placeholder="e.g. 10 January 2027, 5:00 PM IST"
              className="datara-admin-input"
            />
          </div>
          <div>
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Badge Label (Optional)
            </label>
            <input
              type="text"
              value={sectionData.statusLabel || ''}
              onChange={(e) => updateData('statusLabel', e.target.value)}
              placeholder="Open Now"
              className="datara-admin-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
              Registration Instructions
            </label>
            <textarea
              rows={2}
              value={sectionData.instructions || ''}
              onChange={(e) => updateData('instructions', e.target.value)}
              className="datara-admin-input"
            />
          </div>
        </div>
      )}

      {type === 'external_links' && (
        <KeyListEditor
          label="External Links"
          items={sectionData.links}
          onChange={(next) => updateData('links', next)}
          addLabel="Add Link"
          fields={[
            { key: 'label', label: 'Link Label' },
            { key: 'url', label: 'URL (https://...)', type: 'url' },
            { key: 'description', label: 'Description', fullWidth: true },
          ]}
        />
      )}

      {type === 'downloads' && (
        <KeyListEditor
          label="Additional Download Links"
          items={sectionData.downloads}
          onChange={(next) => updateData('downloads', next)}
          addLabel="Add Download Link"
          fields={[
            { key: 'label', label: 'Document Name' },
            { key: 'url', label: 'File URL (https://...)', type: 'url' },
            { key: 'description', label: 'Description', fullWidth: true },
          ]}
        />
      )}

      {type === 'important_instructions' && (
        <div className="space-y-3">
          <StringListEditor
            label="Instruction Bullet Points"
            items={sectionData.instructions}
            onChange={(next) => updateData('instructions', next)}
            placeholder="Report 30 minutes before start time."
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Coordinator Name (Optional)
              </label>
              <input
                type="text"
                value={sectionData.coordinatorName || ''}
                onChange={(e) => updateData('coordinatorName', e.target.value)}
                className="datara-admin-input"
              />
            </div>
            <div>
              <label className="da-muted mb-1 block text-xs font-bold uppercase tracking-wider">
                Coordinator Email (Optional)
              </label>
              <input
                type="email"
                value={sectionData.coordinatorEmail || ''}
                onChange={(e) => updateData('coordinatorEmail', e.target.value)}
                className="datara-admin-input"
              />
            </div>
          </div>
        </div>
      )}

      {/* Contextual Media Slots via existing DATARA staging -> promote Edge Function */}
      {(meta.supportsMediaSlots || []).length > 0 && section.id && (
        <div className="space-y-3 border-t border-[var(--da-border)] pt-4">
          <p className="da-muted text-xs font-extrabold uppercase tracking-wider">
            Section Media (Staged Uploads &rarr; Promote to Public)
          </p>
          {(meta.supportsMediaSlots || []).includes('media') && (
            <div className="space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                    Media External URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={mediaExternalUrl}
                    onChange={(e) => setMediaExternalUrl(e.target.value)}
                    className="datara-admin-input"
                  />
                </div>
                <div>
                  <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                    Media Alt Text
                  </label>
                  <input
                    type="text"
                    value={mediaAlt}
                    onChange={(e) => setMediaAlt(e.target.value)}
                    className="datara-admin-input"
                  />
                </div>
              </div>
              <MediaSlotManager
                entityType={entityType}
                entityId={section.id}
                slot="media"
                label={type === 'hero' ? 'Fallback Poster / Media' : 'Section Media Asset'}
                bucketColumn="media_bucket"
                pathColumn="media_path"
                externalUrlColumn="media_external_url"
                record={section}
                role={role}
                onUpdated={onMediaUpdated}
              />
            </div>
          )}

          {!isDetailSection &&
            (meta.supportsMediaSlots || []).includes('landscape_banner') && (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                      Landscape Banner External URL
                    </label>
                    <input
                      type="url"
                      value={landscapeExternalUrl}
                      onChange={(e) => setLandscapeExternalUrl(e.target.value)}
                      className="datara-admin-input"
                    />
                  </div>
                  <div>
                    <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                      Landscape Banner Alt Text
                    </label>
                    <input
                      type="text"
                      value={landscapeAlt}
                      onChange={(e) => setLandscapeAlt(e.target.value)}
                      className="datara-admin-input"
                    />
                  </div>
                </div>
                <MediaSlotManager
                  entityType="event_section"
                  entityId={section.id}
                  slot="landscape_banner"
                  label="Landscape Banner (16:9)"
                  bucketColumn="landscape_banner_bucket"
                  pathColumn="landscape_banner_path"
                  externalUrlColumn="landscape_banner_external_url"
                  record={section}
                  role={role}
                  onUpdated={onMediaUpdated}
                />
              </div>
            )}

          {!isDetailSection &&
            (meta.supportsMediaSlots || []).includes('portrait_banner') && (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                      Portrait Banner External URL
                    </label>
                    <input
                      type="url"
                      value={portraitExternalUrl}
                      onChange={(e) => setPortraitExternalUrl(e.target.value)}
                      className="datara-admin-input"
                    />
                  </div>
                  <div>
                    <label className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider">
                      Portrait Banner Alt Text
                    </label>
                    <input
                      type="text"
                      value={portraitAlt}
                      onChange={(e) => setPortraitAlt(e.target.value)}
                      className="datara-admin-input"
                    />
                  </div>
                </div>
                <MediaSlotManager
                  entityType="event_section"
                  entityId={section.id}
                  slot="portrait_banner"
                  label="Portrait Banner (9:16 Mobile)"
                  bucketColumn="portrait_banner_bucket"
                  pathColumn="portrait_banner_path"
                  externalUrlColumn="portrait_banner_external_url"
                  record={section}
                  role={role}
                  onUpdated={onMediaUpdated}
                />
              </div>
            )}
        </div>
      )}

      {orphanedCustomMediaRows.length > 0 && (
        <div className="da-alert-warning space-y-2.5 rounded-lg border p-3.5 text-xs">
          <p className="font-extrabold uppercase tracking-wider">
            Orphaned Custom Media References Detected ({orphanedCustomMediaRows.length})
          </p>
          <p>
            These stored media slots belong to removed entries and will block publishing until resolved.
          </p>
          <ul className="space-y-1.5">
            {orphanedCustomMediaRows.map((orphan) => (
              <li
                key={orphan.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--da-border)] bg-[var(--da-surface)] px-2.5 py-1.5"
              >
                <span className="da-text font-semibold">
                  Entry <code>{orphan.item_key}</code> &middot; slot <code>{orphan.slot}</code> ({orphan.media_bucket})
                </span>
                {canManageMedia && (
                  <button
                    type="button"
                    onClick={() =>
                      setRemoveMediaConfirm({
                        mode: 'orphan',
                        entryTitle: orphan.item_key,
                        slots: [orphan],
                        busy: false,
                        error: '',
                      })
                    }
                    className="da-btn-danger inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                    Delete Orphaned Media
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {canEdit && (
        <div className="flex justify-end border-t border-[var(--da-border)] pt-3">
          <button
            type="submit"
            disabled={saving}
            className="da-btn-primary datara-mono-label inline-flex min-h-[40px] items-center gap-2 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Saving Draft...' : 'Save Section Draft'}
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeMediaConfirm)}
        title={
          removeMediaConfirm?.mode === 'orphan'
            ? 'Delete orphaned custom media?'
            : `Remove "${removeMediaConfirm?.entryTitle || 'entry'}" and delete attached media?`
        }
        message={
          removeMediaConfirm
            ? `This entry still has ${removeMediaConfirm.slots.length} stored media slot(s) (${removeMediaConfirm.slots
                .map((s) => `${s.slot}: ${s.media_bucket}`)
                .join(', ')}). Confirming runs the authorized media deletion workflow (preserving any object still shared elsewhere) before removing the entry so no orphaned slot blocks publishing.`
            : ''
        }
        confirmLabel={canManageMedia ? 'Delete Media & Remove' : 'Admin Required'}
        cancelLabel="Keep Entry"
        busy={Boolean(removeMediaConfirm?.busy)}
        errorMessage={removeMediaConfirm?.error || ''}
        onConfirm={canManageMedia ? handleConfirmMediaRemoval : () => setRemoveMediaConfirm(null)}
        onCancel={() => {
          if (!removeMediaConfirm?.busy) setRemoveMediaConfirm(null);
        }}
      />
    </form>
  );
}
