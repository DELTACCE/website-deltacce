import React, { useEffect, useId, useRef, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ALLOWED_DATARA_MEDIA_MIME_TYPES,
  DATARA_MEDIA_MAX_BYTES,
  deleteDataraMedia,
  promoteStagingMedia,
  uploadDataraMedia,
} from '../../../services/dataraMediaApi';
import { resolvePublicMediaUrl } from '../../../services/dataraApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import { supabase } from '../../../lib/supabaseClient';
import { formatFileSize } from '../utils/adminFormatters';
import { AdminAlert, AdminStatusBadge, ConfirmDialog } from './AdminUiPrimitives';

const ACCEPT_ATTR = ALLOWED_DATARA_MEDIA_MIME_TYPES.join(',');

function detectMediaKind(path, mimeType, externalUrl) {
  if (typeof mimeType === 'string') {
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType === 'application/pdf') return 'pdf';
    if (mimeType.startsWith('image/')) return 'image';
  }
  const source = `${path || ''} ${externalUrl || ''}`.toLowerCase().split('?')[0];
  if (/\.(mp4|webm|mov)(\s|$)/.test(source)) return 'video';
  if (/\.pdf(\s|$)/.test(source)) return 'pdf';
  if (/\.(jpg|jpeg|png|webp|gif|avif)(\s|$)/.test(source)) return 'image';
  return 'file';
}

/**
 * Reusable media slot control enforcing staging uploads -> inspection -> promotion.
 * Never attempts direct client-side Supabase Storage writes.
 */
export default function MediaSlotManager({
  entityType,
  entityId,
  slot,
  label,
  bucketColumn,
  pathColumn,
  externalUrlColumn = null,
  record,
  role,
  onUpdated,
}) {
  const inputId = useId();
  const fileInputRef = useRef(null);

  const [busyAction, setBusyAction] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [stagedSignedUrl, setStagedSignedUrl] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const bucket = record?.[bucketColumn] || null;
  const path = record?.[pathColumn] || null;
  const externalUrl = externalUrlColumn ? record?.[externalUrlColumn] || null : null;

  const canUpload = hasDataraPermission(role, DATARA_PERMISSIONS.MEDIA_UPLOAD_STAGING);
  const canPromote = hasDataraPermission(role, DATARA_PERMISSIONS.MEDIA_PROMOTE);
  const canDelete = hasDataraPermission(role, DATARA_PERMISSIONS.MEDIA_MANAGE);

  const isStaged = bucket === 'datara-private-staging' && Boolean(path);
  const isPublic = bucket === 'datara-public-media' && Boolean(path);
  const resolvedPublicUrl = isPublic ? resolvePublicMediaUrl(bucket, path, null) : null;
  const externalPreviewUrl = !isStaged && !isPublic && externalUrl
    ? resolvePublicMediaUrl(null, null, externalUrl)
    : null;

  useEffect(() => {
    let active = true;
    setStagedSignedUrl(null);

    if (!isStaged || !supabase?.storage || !path) {
      return undefined;
    }

    const bucketRef = supabase.storage.from('datara-private-staging');
    if (typeof bucketRef?.createSignedUrl !== 'function') {
      return undefined;
    }

    Promise.resolve(bucketRef.createSignedUrl(path, 120))
      .then((res) => {
        if (active && res?.data?.signedUrl) {
          setStagedSignedUrl(res.data.signedUrl);
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [isStaged, path]);

  const previewUrl = isPublic ? resolvedPublicUrl : isStaged ? stagedSignedUrl : externalPreviewUrl;
  const mediaKind = detectMediaKind(path, record?.mime_type, externalUrl);

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFeedback(null);

    const normalizedMime = typeof file.type === 'string'
      ? file.type.split(';')[0].trim().toLowerCase()
      : '';

    if (!ALLOWED_DATARA_MEDIA_MIME_TYPES.includes(normalizedMime)) {
      setFeedback({
        variant: 'error',
        message: 'Unsupported file type. Allowed formats: JPEG, PNG, WebP, MP4, WebM, PDF.',
      });
      event.target.value = '';
      return;
    }

    if (file.size > DATARA_MEDIA_MAX_BYTES) {
      setFeedback({
        variant: 'error',
        message: `File exceeds the 50 MB maximum (${formatFileSize(file.size)}).`,
      });
      event.target.value = '';
      return;
    }

    setBusyAction('upload');
    const { data, error } = await uploadDataraMedia({
      file,
      entityType,
      entityId,
      slot,
    });
    setBusyAction(null);
    event.target.value = '';

    if (error) {
      setFeedback({ variant: 'error', message: error.message });
      return;
    }

    setFeedback({
      variant: 'success',
      message: 'Uploaded to private staging. Review preview before promoting to public.',
    });
    onUpdated?.(data?.record || null, data);
  };

  const handlePromote = async () => {
    setFeedback(null);
    setBusyAction('promote');
    const { data, error } = await promoteStagingMedia({
      entityType,
      entityId,
      slot,
    });
    setBusyAction(null);

    if (error) {
      setFeedback({ variant: 'error', message: error.message });
      return;
    }

    setFeedback({
      variant: 'success',
      message: 'Asset promoted to datara-public-media and ready for publication.',
    });
    onUpdated?.(data?.record || null, data);
  };

  const handleDeleteConfirmed = async () => {
    setFeedback(null);
    setDeleteError('');
    setBusyAction('delete');
    const { data, error } = await deleteDataraMedia({
      entityType,
      entityId,
      slot,
    });
    setBusyAction(null);

    if (error) {
      setDeleteError(error.message || 'Unable to delete media.');
      return;
    }

    setConfirmDeleteOpen(false);
    setDeleteError('');
    setFeedback({
      variant: 'success',
      message: 'Managed media cleared from this slot.',
    });
    onUpdated?.(data?.record || null, data);
  };

  if (!entityId) {
    return (
      <div className="da-inset rounded-md border-2 border-dashed p-3 text-xs da-muted">
        <p className="da-text font-bold">{label || slot} Media Slot</p>
        <p className="mt-1">Save this record first to upload assets into private staging.</p>
      </div>
    );
  }

  return (
    <section
      aria-label={`${label || slot} media manager`}
      className="da-inset rounded-lg border-2 border-[var(--da-border)] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="datara-heading da-text text-sm font-extrabold">
            {label || slot}
          </h4>
          <p className="da-muted text-xs">
            Slot <code className="da-subtle-pill rounded px-1">{slot}</code> &middot; JPEG, PNG, WebP, MP4, WebM, PDF (max 50 MB)
          </p>
        </div>
        <div>
          {isPublic && (
            <AdminStatusBadge
              value="published"
              label="Public Media"
            />
          )}
          {isStaged && (
            <AdminStatusBadge
              value="scheduled"
              label="Private Staging"
            />
          )}
          {!isPublic && !isStaged && externalPreviewUrl && (
            <AdminStatusBadge value="draft" label="External URL" />
          )}
          {!isPublic && !isStaged && !externalPreviewUrl && (
            <AdminStatusBadge value="archived" label="No Asset" />
          )}
        </div>
      </div>

      {feedback && (
        <AdminAlert
          variant={feedback.variant}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {isStaged && (
        <div className="da-alert-warning flex items-start gap-2 rounded border px-3 py-2 text-xs">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Stored in <strong>datara-private-staging</strong>. Public pages cannot view or publish this record until promoted.
          </span>
        </div>
      )}

      {(path || externalPreviewUrl) && (
        <div className="da-surface rounded-md border p-3 space-y-2">
          {previewUrl && mediaKind === 'image' && (
            <img
              src={previewUrl}
              alt={record?.alt_text || record?.poster_alt || record?.logo_alt || record?.photo_alt || label || slot}
              className="da-inset max-h-48 w-auto max-w-full rounded border object-contain"
            />
          )}
          {previewUrl && mediaKind === 'video' && (
            <video
              src={previewUrl}
              controls
              className="max-h-56 w-full rounded border border-[var(--da-border)] bg-black"
            />
          )}
          {previewUrl && mediaKind === 'pdf' && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded border border-[var(--da-border)] bg-[#FFE02E] px-3 py-1.5 text-xs font-bold text-[#170C2B]"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Open PDF Preview
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          {!previewUrl && path && (
            <div className="da-muted flex items-center gap-2 text-xs">
              {mediaKind === 'video' ? (
                <Film className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <ImageIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>Private asset stored (preview unavailable without active storage session)</span>
            </div>
          )}
          <div className="da-muted text-[11px] break-all">
            {bucket && path ? (
              <span>
                <strong>{bucket}</strong> / <code>{path}</code>
              </span>
            ) : (
              <span>
                <strong>External URL:</strong> <code>{externalPreviewUrl}</code>
              </span>
            )}
          </div>
        </div>
      )}

      <div className="relative flex flex-wrap items-center gap-2.5">
        {canUpload && (
          <>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept={ACCEPT_ATTR}
              onChange={handleFileSelected}
              className="sr-only"
            />
            <label
              htmlFor={inputId}
              className={`da-btn-secondary inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded px-3.5 py-1.5 text-xs font-bold hover:!bg-[#FFE02E] hover:!text-[#170C2B] ${
                busyAction ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {busyAction === 'upload'
                ? 'Uploading to staging...'
                : path
                ? 'Replace via Staging'
                : 'Upload to Staging'}
            </label>
          </>
        )}

        {isStaged && (
          <button
            type="button"
            disabled={!canPromote || Boolean(busyAction)}
            onClick={handlePromote}
            title={
              canPromote
                ? 'Promote staged media to datara-public-media'
                : 'Only Admin or Super Admin can promote media to public'
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded border-2 border-[var(--da-border)] bg-[#A4E22B] px-3.5 py-1.5 text-xs font-bold text-[#170C2B] hover:bg-[#FFE02E] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {canPromote ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {busyAction === 'promote'
              ? 'Promoting...'
              : canPromote
              ? 'Promote to Public'
              : 'Promote (Admin Only)'}
          </button>
        )}

        {canDelete && (bucket || path) && (
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => {
              setDeleteError('');
              setConfirmDeleteOpen(true);
            }}
            className="da-btn-danger inline-flex min-h-[40px] items-center gap-1.5 rounded border-2 px-3 py-1.5 text-xs font-bold disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete Media
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete managed media?"
        message={`This removes the stored file from ${bucket || 'storage'} for this ${slot} slot. Note: published records cannot delete stored media until unpublished or replaced.`}
        confirmLabel="Delete Media"
        busy={busyAction === 'delete'}
        errorMessage={deleteError}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => {
          setDeleteError('');
          setConfirmDeleteOpen(false);
        }}
      />
    </section>
  );
}
