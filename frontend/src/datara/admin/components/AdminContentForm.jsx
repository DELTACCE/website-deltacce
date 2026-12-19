import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import {
  DATARA_PERMISSIONS,
  hasDataraPermission,
} from '../../../services/dataraAuth';
import {
  fromKolkataDateTimeInput,
  prettifyEnum,
  slugifyText,
  toKolkataDateTimeInput,
  tryParseJsonText,
} from '../utils/adminFormatters';
import { EDITOR_ALLOWED_STATUSES } from '../config/contentEntities';
import { AdminAlert } from './AdminUiPrimitives';
import MediaSlotManager from './MediaSlotManager';

function findDefaultLookupEventId(field, lookups) {
  if (!field?.defaultSlug || !Array.isArray(lookups?.events)) return '';
  const match = lookups.events.find((ev) => ev.slug === field.defaultSlug);
  return match?.id || '';
}

function buildInitialValues(entityConfig, record, isCreate, lookups = {}) {
  const initial = {};
  for (const field of entityConfig.fields) {
    const raw = record?.[field.name];
    if (field.type === 'checkbox') {
      initial[field.name] =
        typeof raw === 'boolean' ? raw : Boolean(field.defaultValue);
    } else if (field.type === 'number') {
      if (raw !== null && raw !== undefined) {
        initial[field.name] = String(raw);
      } else if (field.nullable) {
        initial[field.name] = '';
      } else {
        initial[field.name] =
          field.defaultValue !== undefined ? String(field.defaultValue) : '0';
      }
    } else if (field.type === 'datetime-ist') {
      initial[field.name] = raw ? toKolkataDateTimeInput(raw) : '';
    } else if (field.type === 'time') {
      initial[field.name] = typeof raw === 'string' && raw ? raw.slice(0, 5) : '';
    } else if (field.type === 'date') {
      initial[field.name] = typeof raw === 'string' && raw ? raw.slice(0, 10) : '';
    } else if (field.type === 'json-any' || field.type === 'json-object') {
      const target = raw !== undefined ? raw : field.defaultValue ?? {};
      initial[field.name] = JSON.stringify(target, null, 2);
    } else if (
      isCreate &&
      field.type === 'lookup-event' &&
      (raw === null || raw === undefined || raw === '') &&
      field.defaultSlug
    ) {
      initial[field.name] = findDefaultLookupEventId(field, lookups);
    } else {
      initial[field.name] =
        raw !== null && raw !== undefined
          ? String(raw)
          : isCreate && field.defaultValue !== undefined
          ? String(field.defaultValue)
          : '';
    }
  }
  return initial;
}

function validateAndBuildPayload(entityConfig, values, currentRecord, isCreate, role) {
  const payload = {};
  const canPublish = hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_PUBLISH);

  for (const field of entityConfig.fields) {
    const rawVal = values[field.name];

    if (field.type === 'checkbox') {
      payload[field.name] = Boolean(rawVal);
      continue;
    }

    if (field.type === 'number') {
      const str = String(rawVal ?? '').trim();
      if (!str && field.required) {
        return { payload: null, error: `${field.label} is required.` };
      }
      if (!str) {
        payload[field.name] = field.nullable ? null : 0;
        continue;
      }
      const parsed = Number(str);
      if (!Number.isInteger(parsed)) {
        return { payload: null, error: `${field.label} must be an integer.` };
      }
      if (field.min !== undefined && parsed < field.min) {
        return { payload: null, error: `${field.label} must be at least ${field.min}.` };
      }
      if (field.max !== undefined && parsed > field.max) {
        return { payload: null, error: `${field.label} must be at most ${field.max}.` };
      }
      payload[field.name] = parsed;
      continue;
    }

    if (field.type === 'json-any' || field.type === 'json-object') {
      const { value, error } = tryParseJsonText(rawVal);
      if (error) {
        return { payload: null, error: `${field.label}: ${error}` };
      }
      if (
        field.type === 'json-object' &&
        (value === null || typeof value !== 'object' || Array.isArray(value))
      ) {
        return {
          payload: null,
          error: `${field.label} must be a JSON object (e.g. {}).`,
        };
      }
      payload[field.name] = value;
      continue;
    }

    if (field.type === 'datetime-ist') {
      const trimmed = typeof rawVal === 'string' ? rawVal.trim() : '';
      payload[field.name] = trimmed ? fromKolkataDateTimeInput(trimmed) : null;
      continue;
    }

    const trimmed = typeof rawVal === 'string' ? rawVal.trim() : '';

    if (field.required && !trimmed) {
      return { payload: null, error: `${field.label} is required.` };
    }

    if (field.type === 'url' && trimmed && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(trimmed)) {
      return {
        payload: null,
        error: `${field.label} must be a valid http:// or https:// URL.`,
      };
    }

    if (field.type === 'email' && trimmed && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) {
      return {
        payload: null,
        error: `${field.label} must be a valid email address.`,
      };
    }

    if (field.type === 'tel' && trimmed && (trimmed.length < 7 || trimmed.length > 30)) {
      return {
        payload: null,
        error: `${field.label} must be 7 to 30 characters.`,
      };
    }

    if (field.pattern && trimmed && !new RegExp(field.pattern).test(trimmed)) {
      return {
        payload: null,
        error: `${field.label} format is invalid.${field.help ? ` ${field.help}` : ''}`,
      };
    }

    payload[field.name] = trimmed ? trimmed : null;
  }

  if (entityConfig.hasStatusField && payload.status) {
    if (!canPublish && !EDITOR_ALLOWED_STATUSES.includes(payload.status)) {
      return {
        payload: null,
        error: 'Editors may only set status to draft or unpublished.',
      };
    }
    if (payload.status === 'scheduled' && !payload.published_at) {
      return {
        payload: null,
        error: 'Scheduled status requires a future Published At (IST) timestamp.',
      };
    }
    if (payload.status === 'published') {
      const stagingSlot = (entityConfig.mediaSlots || []).find(
        (slot) => currentRecord?.[slot.bucketCol] === 'datara-private-staging'
      );
      if (stagingSlot) {
        return {
          payload: null,
          error: `Promote staged "${stagingSlot.label}" asset to datara-public-media before publishing.`,
        };
      }
    }
  }

  if (payload.start_at && payload.end_at && new Date(payload.end_at) < new Date(payload.start_at)) {
    return { payload: null, error: 'End Time must be equal to or after Start Time.' };
  }
  if (payload.start_time && payload.end_time && payload.end_time < payload.start_time) {
    return { payload: null, error: 'End Time must be equal to or after Start Time.' };
  }
  if (
    payload.performance_start_at &&
    payload.performance_end_at &&
    new Date(payload.performance_end_at) < new Date(payload.performance_start_at)
  ) {
    return {
      payload: null,
      error: 'Set End time must be equal to or after Set Start time.',
    };
  }

  if (entityConfig.key === 'gallery') {
    const hasManagedMedia = Boolean(
      currentRecord?.media_bucket && currentRecord?.media_path
    );
    const hasExternalMedia = Boolean(payload.external_media_url);
    if (!hasManagedMedia && !hasExternalMedia) {
      return {
        payload: null,
        error: isCreate
          ? 'Provide an External Media URL to create this gallery item (you can replace it via Staging Media upload after saving).'
          : 'Gallery items require either a stored media asset or an External Media URL.',
      };
    }
  }

  return { payload, error: null };
}

export default function AdminContentForm({
  entityConfig,
  record = null,
  lookups = {},
  role,
  onSaved,
  onMediaUpdated,
  onCancel,
}) {
  const isCreate = !record?.id;
  const bodyRef = useRef(null);
  const [activeRecord, setActiveRecord] = useState(record);
  const [values, setValues] = useState(() =>
    buildInitialValues(entityConfig, record, isCreate, lookups)
  );
  const slugManuallyEditedRef = useRef(Boolean(record?.slug));
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isCreate) return;
    entityConfig.fields.forEach((field) => {
      if (field.type !== 'lookup-event' || !field.defaultSlug) return;
      const defaultId = findDefaultLookupEventId(field, lookups);
      if (!defaultId) return;
      setValues((prev) => (prev[field.name] ? prev : { ...prev, [field.name]: defaultId }));
    });
  }, [isCreate, entityConfig.fields, lookups]);

  const canPublish = hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_PUBLISH);
  const editorLockedExisting =
    !isCreate &&
    entityConfig.hasStatusField &&
    role === 'editor' &&
    !EDITOR_ALLOWED_STATUSES.includes(activeRecord?.status);

  const settingsReadOnly =
    entityConfig.requiresManageSettingsToWrite &&
    !hasDataraPermission(role, DATARA_PERMISSIONS.SETTINGS_MANAGE);

  const formReadOnly = editorLockedExisting || settingsReadOnly;

  const statusOptions = useMemo(() => {
    if (!canPublish) return EDITOR_ALLOWED_STATUSES;
    return entityConfig.statuses || [];
  }, [canPublish, entityConfig.statuses]);

  const autoSlugField = useMemo(
    () => entityConfig.fields.find((f) => f.type === 'slug' && f.autoSuggest && f.slugSource) || null,
    [entityConfig.fields]
  );

  const setFieldValue = (name, val) => {
    if (name === autoSlugField?.name) {
      slugManuallyEditedRef.current = Boolean(String(val ?? '').trim());
    }
    setValues((prev) => {
      const next = { ...prev, [name]: val };
      if (isCreate && autoSlugField && !slugManuallyEditedRef.current && name === autoSlugField.slugSource) {
        next[autoSlugField.name] = slugifyText(val || '');
      }
      return next;
    });
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (formReadOnly) return;

    setErrorMessage('');
    const { payload, error } = validateAndBuildPayload(
      entityConfig,
      values,
      activeRecord,
      isCreate,
      role
    );
    if (error) {
      setErrorMessage(error);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    setSubmitting(true);
    const res = isCreate
      ? await entityConfig.api.create(payload)
      : await entityConfig.api.update(activeRecord.id, payload);
    setSubmitting(false);

    if (res.error) {
      setErrorMessage(res.error.message || 'Unable to save record.');
      bodyRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }

    onSaved?.(res.data, isCreate);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-1 min-h-0 flex-col overflow-hidden"
    >
      <div
        ref={bodyRef}
        data-testid="datara-admin-dialog-body"
        className="datara-admin-dialog-body px-5 py-4 space-y-6"
      >
        {formReadOnly && (
          <AdminAlert
            variant="warning"
            title="Read-Only Access"
            message={
              settingsReadOnly
                ? 'Only Admin or Super Admin roles may create or edit Site Settings.'
                : 'Editors can only modify records currently in draft or unpublished status.'
            }
          />
        )}

        {errorMessage && (
          <AdminAlert
            variant="error"
            title="Unable to Save"
            message={errorMessage}
            onDismiss={() => setErrorMessage('')}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {entityConfig.fields.map((field) => {
            const inputId = `field-${entityConfig.key}-${field.name}`;
            const isFullWidth =
              field.type === 'textarea' ||
              field.type === 'json-any' ||
              field.type === 'json-object' ||
              field.type === 'checkbox';

            if (field.type === 'checkbox') {
              return (
                <div
                  key={field.name}
                  className="da-inset sm:col-span-2 flex items-start gap-3 rounded-md border px-3.5 py-2.5"
                >
                  <input
                    id={inputId}
                    type="checkbox"
                    disabled={formReadOnly}
                    checked={Boolean(values[field.name])}
                    onChange={(e) => setFieldValue(field.name, e.target.checked)}
                    className="mt-0.5 h-5 w-5 accent-[#5E1A93]"
                  />
                  <div className="min-w-0 flex-1">
                    <label htmlFor={inputId} className="da-text block text-sm font-bold cursor-pointer">
                      {field.label}
                    </label>
                    {field.help && <p className="da-muted mt-0.5 text-xs">{field.help}</p>}
                  </div>
                </div>
              );
            }

            return (
              <div key={field.name} className={isFullWidth ? 'sm:col-span-2' : ''}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor={inputId} className="da-text text-xs font-bold uppercase tracking-wide">
                    {field.label}
                    {field.required && <span className="ml-1 text-[#E6177C]">*</span>}
                  </label>
                  {field.type === 'slug' && field.slugSource && !formReadOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        setFieldValue(field.name, slugifyText(values[field.slugSource] || ''))
                      }
                      className="inline-flex items-center gap-1 rounded border border-[var(--da-border)] bg-[#FFE02E] px-2 py-0.5 text-[11px] font-bold text-[#170C2B]"
                    >
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Generate
                    </button>
                  )}
                </div>

                {field.type === 'textarea' ? (
                  <textarea
                    id={inputId}
                    rows={field.rows || 3}
                    disabled={formReadOnly}
                    required={field.required}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-textarea"
                  />
                ) : field.type === 'json-any' || field.type === 'json-object' ? (
                  <textarea
                    id={inputId}
                    rows={5}
                    disabled={formReadOnly}
                    spellCheck={false}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-textarea font-mono text-xs"
                  />
                ) : field.type === 'status' ? (
                  <select
                    id={inputId}
                    disabled={formReadOnly}
                    value={values[field.name] ?? 'draft'}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-select"
                  >
                    {statusOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {prettifyEnum(opt)}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'select' ? (
                  <select
                    id={inputId}
                    disabled={formReadOnly}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-select"
                  >
                    {!field.required && <option value="">None</option>}
                    {field.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {prettifyEnum(opt)}
                      </option>
                    ))}
                  </select>
                ) : field.type === 'lookup-event' ? (
                  <select
                    id={inputId}
                    disabled={formReadOnly}
                    required={field.required}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-select"
                  >
                    <option value="">
                      {field.required ? 'Select parent event...' : 'Standalone / Unlinked'}
                    </option>
                    {(lookups.events || []).map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({ev.status})
                      </option>
                    ))}
                  </select>
                ) : field.type === 'lookup-award-category' ? (
                  <select
                    id={inputId}
                    disabled={formReadOnly}
                    required={field.required}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-select"
                  >
                    <option value="">Select award category...</option>
                    {(lookups.awardCategories || []).map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name} ({cat.status})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id={inputId}
                    type={
                      field.type === 'datetime-ist'
                        ? 'datetime-local'
                        : field.type === 'date'
                        ? 'date'
                        : field.type === 'time'
                        ? 'time'
                        : field.type === 'number'
                        ? 'number'
                        : field.type === 'url'
                        ? 'url'
                        : field.type === 'email'
                        ? 'email'
                        : field.type === 'tel'
                        ? 'tel'
                        : 'text'
                    }
                    min={field.type === 'number' && field.min !== undefined ? field.min : undefined}
                    max={field.type === 'number' && field.max !== undefined ? field.max : undefined}
                    disabled={formReadOnly}
                    required={field.required}
                    maxLength={field.maxLength}
                    autoCorrect={field.type === 'slug' || field.type === 'url' ? 'off' : undefined}
                    autoCapitalize={field.type === 'slug' || field.type === 'url' ? 'none' : undefined}
                    spellCheck={field.type === 'slug' || field.type === 'url' ? false : undefined}
                    value={values[field.name] ?? ''}
                    onChange={(e) => setFieldValue(field.name, e.target.value)}
                    className="datara-admin-input"
                  />
                )}

                {field.help && <p className="da-muted mt-1 text-[11px]">{field.help}</p>}
              </div>
            );
          })}
        </div>

        {(entityConfig.mediaSlots || []).length > 0 && (
          <div className="da-divider space-y-3 border-t-2 pt-5">
            <h3 className="datara-heading da-accent text-sm font-extrabold uppercase tracking-wider">
              Managed Media Assets
            </h3>
            {entityConfig.mediaSlots.map((slotCfg) => (
              <MediaSlotManager
                key={slotCfg.slot}
                entityType={slotCfg.entityType}
                entityId={activeRecord?.id}
                slot={slotCfg.slot}
                label={slotCfg.label}
                bucketColumn={slotCfg.bucketCol}
                pathColumn={slotCfg.pathCol}
                externalUrlColumn={slotCfg.externalCol}
                record={activeRecord}
                role={role}
                onUpdated={(updatedRow, actionResult) => {
                  // Partial row from manage-datara-media returns only id, status, and the
                  // mutated slot columns; merge into activeRecord so sibling slots and fields stay intact.
                  setActiveRecord((prev) => {
                    const base = prev ? { ...prev } : {};
                    if (updatedRow && typeof updatedRow === 'object') {
                      return { ...base, ...updatedRow };
                    }
                    if (actionResult?.action === 'delete') {
                      base[slotCfg.bucketCol] = null;
                      base[slotCfg.pathCol] = null;
                      return base;
                    }
                    if (actionResult?.bucket && actionResult?.path) {
                      base[slotCfg.bucketCol] = actionResult.bucket;
                      base[slotCfg.pathCol] = actionResult.path;
                      return base;
                    }
                    return prev;
                  });
                  onMediaUpdated?.(updatedRow, actionResult);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <footer
        data-testid="datara-admin-dialog-footer"
        className="datara-admin-dialog-footer flex shrink-0 flex-wrap items-center justify-end gap-3 px-5 py-3.5"
      >
        <button
          type="button"
          disabled={submitting}
          onClick={onCancel}
          className="da-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded px-5 py-2 text-sm font-bold"
        >
          {formReadOnly ? 'Close' : 'Cancel'}
        </button>
        {!formReadOnly && (
          <button
            type="submit"
            disabled={submitting}
            className="da-btn-primary datara-mono-label inline-flex min-h-[44px] items-center justify-center rounded px-5 py-2 text-sm font-extrabold uppercase tracking-wider disabled:opacity-50"
          >
            {submitting ? 'Saving...' : isCreate ? `Create ${entityConfig.singular}` : 'Save Changes'}
          </button>
        )}
      </footer>
    </form>
  );
}
