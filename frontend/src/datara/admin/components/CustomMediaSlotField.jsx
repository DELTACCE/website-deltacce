import React, { useEffect, useState } from 'react';
import { AlertTriangle, Upload } from 'lucide-react';
import { ensureBuilderCustomMediaSlot } from '../../../services/eventBuilderApi';
import { resolvePublicMediaUrl } from '../../../services/dataraApi';
import { AdminAlert, AdminStatusBadge } from './AdminUiPrimitives';
import MediaSlotManager from './MediaSlotManager';

/**
 * Adapter around MediaSlotManager for normalized custom builder section items
 * stored in `datara_builder_custom_media`.
 * Never requires administrators to enter raw Storage bucket names or file paths.
 */
export default function CustomMediaSlotField({
  pageId,
  parentScope = 'event_section',
  sectionId = null,
  itemSectionId = null,
  sectionType,
  itemKey,
  slot,
  label,
  altText = '',
  customMediaRecord = null,
  externalFallbackUrl = '',
  role,
  onMediaUpdated,
}) {
  const [localRecord, setLocalRecord] = useState(customMediaRecord);
  const [initializing, setInitializing] = useState(false);
  const [initError, setInitError] = useState('');
  const [missingPublicFile, setMissingPublicFile] = useState(false);

  useEffect(() => {
    setLocalRecord(customMediaRecord);
    setMissingPublicFile(false);
  }, [customMediaRecord]);

  const activeRecord = localRecord || customMediaRecord;
  const isInvalidBucket =
    Boolean(activeRecord?.media_bucket) &&
    activeRecord.media_bucket !== 'datara-public-media' &&
    activeRecord.media_bucket !== 'datara-private-staging';

  useEffect(() => {
    let cancelled = false;
    if (
      activeRecord?.media_bucket !== 'datara-public-media' ||
      !activeRecord?.media_path ||
      typeof fetch !== 'function'
    ) {
      setMissingPublicFile(false);
      return undefined;
    }

    const url = resolvePublicMediaUrl('datara-public-media', activeRecord.media_path, null);
    if (!url || typeof window === 'undefined' || process.env.NODE_ENV === 'test') {
      return undefined;
    }

    fetch(url, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled && !res.ok) setMissingPublicFile(true);
      })
      .catch(() => null);

    return () => {
      cancelled = true;
    };
  }, [activeRecord?.media_bucket, activeRecord?.media_path]);

  const handleEnableSlot = async () => {
    if (!pageId || (!sectionId && !itemSectionId) || !itemKey) return;
    setInitializing(true);
    setInitError('');
    const res = await ensureBuilderCustomMediaSlot({
      pageId,
      parentScope,
      sectionId,
      itemSectionId,
      sectionType,
      itemKey,
      slot,
      altText,
    });
    setInitializing(false);
    if (res.error) {
      setInitError(res.error.message || 'Unable to initialize custom media slot.');
      return;
    }
    setLocalRecord(res.data);
    onMediaUpdated?.(res.data);
  };

  if (!activeRecord?.id) {
    return (
      <div className="da-inset rounded-md border border-dashed border-[var(--da-border)] p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="da-text text-xs font-extrabold">{label}</p>
            <p className="da-muted text-[11px]">
              Slot <code className="da-subtle-pill rounded px-1">{slot}</code> &middot; Staging upload managed automatically
            </p>
          </div>
          <AdminStatusBadge value="archived" label="No Asset" />
        </div>
        {initError && (
          <AdminAlert
            variant="error"
            message={initError}
            onDismiss={() => setInitError('')}
          />
        )}
        <button
          type="button"
          disabled={initializing || !pageId || !itemKey}
          onClick={handleEnableSlot}
          className="da-btn-secondary inline-flex min-h-[34px] items-center gap-1.5 rounded px-3 py-1 text-xs font-bold disabled:opacity-50"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          {initializing ? 'Preparing Media Slot...' : `Prepare ${label} Upload`}
        </button>
      </div>
    );
  }

  const slotRecord = {
    ...activeRecord,
    alt_text: altText || activeRecord.alt_text || '',
    fallback_external_url: externalFallbackUrl || activeRecord.media_external_url || null,
  };

  return (
    <div className="space-y-1.5">
      {(isInvalidBucket || missingPublicFile) && (
        <div className="da-alert-warning flex items-start gap-2 rounded border px-3 py-2 text-xs">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {isInvalidBucket
              ? `Invalid media bucket reference "${activeRecord.media_bucket}" detected. Re-upload or clear this slot before publishing.`
              : 'Public storage object was not found at this path. Re-upload and promote before publishing.'}
          </span>
        </div>
      )}
      <MediaSlotManager
        entityType="builder_custom_media"
        entityId={activeRecord.id}
        slot={slot}
        label={label}
        bucketColumn="media_bucket"
        pathColumn="media_path"
        externalUrlColumn="fallback_external_url"
        record={slotRecord}
        role={role}
        onUpdated={(updatedRow) => {
          if (updatedRow) {
            setLocalRecord((prev) => ({ ...(prev || {}), ...updatedRow }));
          }
          onMediaUpdated?.(updatedRow);
        }}
      />
    </div>
  );
}
