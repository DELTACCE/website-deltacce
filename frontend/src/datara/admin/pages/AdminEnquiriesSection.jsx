import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RefreshCw, Trash2 } from 'lucide-react';
import {
  deleteEnquiry,
  getEnquiryById,
  listEnquiries,
  updateEnquiryStatus,
} from '../../../services/dataraAdminApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import {
  formatKolkataDateTime,
  fromKolkataDateTimeInput,
  prettifyEnum,
  toKolkataDateTimeInput,
} from '../utils/adminFormatters';
import {
  AdminAlert,
  AdminDialog,
  AdminSearchInput,
  AdminStatusBadge,
  ConfirmDialog,
  PaginationBar,
} from '../components/AdminUiPrimitives';

const PAGE_SIZE = 20;
const ENQUIRY_TYPES = ['contact', 'sponsorship'];
const ENQUIRY_STATUSES = ['new', 'in_review', 'handled', 'archived'];

export default function AdminEnquiriesSection({ role }) {
  const canRead = hasDataraPermission(role, DATARA_PERMISSIONS.ENQUIRIES_READ);
  const canManage = hasDataraPermission(role, DATARA_PERMISSIONS.ENQUIRIES_MANAGE);

  const [rows, setRows] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    record: null,
    status: 'new',
    adminNotes: '',
    handledAtInput: '',
    saving: false,
    error: '',
  });

  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    record: null,
    busy: false,
    error: '',
  });

  const loadRows = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');

    const opts = { limit: PAGE_SIZE + 1, offset: page * PAGE_SIZE };
    if (typeFilter) opts.type = typeFilter;
    if (statusFilter) opts.status = statusFilter;

    const res = await listEnquiries(opts);
    setLoading(false);

    if (res.error) {
      setError(res.error.message || 'Unable to load enquiries.');
      setRows([]);
      setHasMore(false);
      return;
    }

    const list = res.data || [];
    setHasMore(list.length > PAGE_SIZE);
    setRows(list.slice(0, PAGE_SIZE));
  }, [canRead, page, typeFilter, statusFilter]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      [row.name, row.email, row.organisation, row.subject, row.message]
        .some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [rows, searchQuery]);

  if (!canRead) {
    return (
      <AdminAlert
        variant="error"
        title="Access Restricted"
        message="Enquiries contain personal contact information and are restricted to Admin and Super Admin roles."
      />
    );
  }

  const openDetailModal = async (row) => {
    setDetailModal({
      open: true,
      loading: true,
      record: row,
      status: row.status || 'new',
      adminNotes: row.adminNotes || '',
      handledAtInput: row.handledAt ? toKolkataDateTimeInput(row.handledAt) : '',
      saving: false,
      error: '',
    });

    const fresh = await getEnquiryById(row.id);
    if (!fresh.error && fresh.data) {
      setDetailModal((prev) => ({
        ...prev,
        loading: false,
        record: fresh.data,
        status: fresh.data.status || 'new',
        adminNotes: fresh.data.adminNotes || '',
        handledAtInput: fresh.data.handledAt ? toKolkataDateTimeInput(fresh.data.handledAt) : '',
      }));
    } else {
      setDetailModal((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleSaveEnquiry = async (event) => {
    event.preventDefault();
    if (!canManage || !detailModal.record) return;

    setDetailModal((prev) => ({ ...prev, saving: true, error: '' }));

    const payload = {
      status: detailModal.status,
      adminNotes: detailModal.adminNotes.trim() || null,
    };

    if (detailModal.handledAtInput) {
      payload.handledAt = fromKolkataDateTimeInput(detailModal.handledAtInput);
    } else if (detailModal.record.handledAt) {
      payload.handledAt = null;
    }

    const res = await updateEnquiryStatus(detailModal.record.id, payload);
    if (res.error) {
      setDetailModal((prev) => ({
        ...prev,
        saving: false,
        error: res.error.message || 'Unable to update enquiry.',
      }));
      return;
    }

    setDetailModal({
      open: false,
      loading: false,
      record: null,
      status: 'new',
      adminNotes: '',
      handledAtInput: '',
      saving: false,
      error: '',
    });
    setToast({ variant: 'success', message: 'Enquiry workflow updated.' });
    loadRows();
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.record) return;
    setDeleteDialog((prev) => ({ ...prev, busy: true, error: '' }));

    const res = await deleteEnquiry(deleteDialog.record.id);
    if (res.error) {
      setDeleteDialog((prev) => ({
        ...prev,
        busy: false,
        error: res.error.message || 'Unable to delete enquiry.',
      }));
      return;
    }

    setDeleteDialog({ open: false, record: null, busy: false, error: '' });
    setToast({ variant: 'success', message: 'Enquiry deleted permanently.' });
    loadRows();
  };

  return (
    <div className="space-y-5">
      <div className="da-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
        <div>
          <h3 className="datara-heading da-text text-xl font-extrabold">
            Enquiries Inbox
          </h3>
          <p className="da-muted mt-1 text-xs">
            Review contact and sponsorship requests, log internal notes, and update status. Rate-limit hashes are never exposed in this console.
          </p>
        </div>
        <button
          type="button"
          onClick={loadRows}
          className="da-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded px-3.5 py-2 text-xs font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      <section
        aria-label="Enquiry filters"
        className="da-panel flex flex-wrap items-end gap-3 rounded-lg p-4"
      >
        <AdminSearchInput
          id="search-enquiries"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search name, email, organization, subject..."
        />

        <div className="min-w-[165px]">
          <label
            htmlFor="filter-enquiry-type"
            className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider"
          >
            Type
          </label>
          <select
            id="filter-enquiry-type"
            value={typeFilter}
            onChange={(e) => {
              setPage(0);
              setTypeFilter(e.target.value);
            }}
            className="datara-admin-select"
          >
            <option value="">All Types</option>
            {ENQUIRY_TYPES.map((t) => (
              <option key={t} value={t}>
                {prettifyEnum(t)}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-[165px]">
          <label
            htmlFor="filter-enquiry-status"
            className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider"
          >
            Status
          </label>
          <select
            id="filter-enquiry-status"
            value={statusFilter}
            onChange={(e) => {
              setPage(0);
              setStatusFilter(e.target.value);
            }}
            className="datara-admin-select"
          >
            <option value="">All Statuses</option>
            {ENQUIRY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {prettifyEnum(s)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading ? (
        <LoadingState message="Loading enquiries..." />
      ) : error ? (
        <ErrorState title="Unable to Load Enquiries" message={error} onRetry={loadRows} />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          title="No Enquiries Found"
          description="No contact or sponsorship enquiries match the current filter."
        />
      ) : (
        <div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Enquiries list"
            className="datara-admin-table-region"
          >
            <table className="datara-admin-table">
              <thead>
                <tr>
                  <th scope="col">Sender</th>
                  <th scope="col">Type</th>
                  <th scope="col">Topic / Organization</th>
                  <th scope="col">Received (IST)</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" className="da-text font-bold">
                      <div>{row.name}</div>
                      <div className="da-muted text-xs font-normal">{row.email}</div>
                    </th>
                    <td data-label="Type">{prettifyEnum(row.enquiryType)}</td>
                    <td data-label="Topic / Organization">
                      {row.enquiryType === 'sponsorship'
                        ? row.organisation || row.sponsorshipInterest || 'Sponsorship'
                        : row.subject || 'General Contact'}
                    </td>
                    <td data-label="Received (IST)" className="whitespace-nowrap text-xs">
                      {formatKolkataDateTime(row.createdAt)}
                    </td>
                    <td data-label="Status">
                      <AdminStatusBadge value={row.status} />
                    </td>
                    <td data-label="Actions" className="text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openDetailModal(row)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--da-border)] bg-[#F5E11B] px-2.5 py-1 text-xs font-bold text-[#14091E] hover:bg-[#E61C7A] hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Inspect &amp; Update
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteDialog({
                                open: true,
                                record: row,
                                busy: false,
                                error: '',
                              })
                            }
                            className="da-btn-danger inline-flex min-h-[36px] items-center gap-1 rounded border px-2.5 py-1 text-xs font-bold"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={page}
            pageSize={PAGE_SIZE}
            itemCount={visibleRows.length}
            hasMore={hasMore}
            onPageChange={setPage}
          />
        </div>
      )}

      <AdminDialog
        open={detailModal.open}
        onClose={() =>
          setDetailModal({
            open: false,
            loading: false,
            record: null,
            status: 'new',
            adminNotes: '',
            handledAtInput: '',
            saving: false,
            error: '',
          })
        }
        title={
          detailModal.record
            ? `${prettifyEnum(detailModal.record.enquiryType)} Enquiry — ${detailModal.record.name}`
            : 'Enquiry Details'
        }
        subtitle={
          detailModal.record
            ? `Received ${formatKolkataDateTime(detailModal.record.createdAt)}`
            : ''
        }
        maxWidthClass="w-full max-w-2xl"
      >
        {detailModal.open && detailModal.record && (
          <div className="space-y-5">
            {detailModal.loading && <LoadingState message="Refreshing latest enquiry details..." />}

            <dl className="da-inset grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-md border p-4 text-xs">
              <div>
                <dt className="da-muted font-bold uppercase">Name</dt>
                <dd className="da-text mt-0.5 text-sm font-bold">{detailModal.record.name}</dd>
              </div>
              <div>
                <dt className="da-muted font-bold uppercase">Email</dt>
                <dd className="da-text mt-0.5 font-medium">{detailModal.record.email}</dd>
              </div>
              <div>
                <dt className="da-muted font-bold uppercase">Phone</dt>
                <dd className="da-text mt-0.5">{detailModal.record.phone || '—'}</dd>
              </div>
              <div>
                <dt className="da-muted font-bold uppercase">Organization</dt>
                <dd className="da-text mt-0.5">{detailModal.record.organisation || '—'}</dd>
              </div>
              <div>
                <dt className="da-muted font-bold uppercase">Subject / Interest</dt>
                <dd className="da-text mt-0.5">
                  {detailModal.record.subject || detailModal.record.sponsorshipInterest || '—'}
                </dd>
              </div>
              <div>
                <dt className="da-muted font-bold uppercase">Source Page</dt>
                <dd className="da-text mt-0.5">{detailModal.record.sourcePage || '—'}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="da-muted font-bold uppercase">Message</dt>
                <dd className="da-surface mt-1 whitespace-pre-wrap rounded border p-3 text-sm">
                  {detailModal.record.message}
                </dd>
              </div>
            </dl>

            <form onSubmit={handleSaveEnquiry} className="da-divider space-y-4 border-t pt-4">
              {detailModal.error && (
                <AdminAlert
                  variant="error"
                  message={detailModal.error}
                  onDismiss={() => setDetailModal((prev) => ({ ...prev, error: '' }))}
                />
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="enquiry-status-select"
                    className="da-text mb-1 block text-xs font-bold uppercase tracking-wider"
                  >
                    Workflow Status
                  </label>
                  <select
                    id="enquiry-status-select"
                    disabled={!canManage}
                    value={detailModal.status}
                    onChange={(e) =>
                      setDetailModal((prev) => ({ ...prev, status: e.target.value }))
                    }
                    className="datara-admin-select"
                  >
                    {ENQUIRY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {prettifyEnum(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="enquiry-handled-at"
                    className="da-text mb-1 block text-xs font-bold uppercase tracking-wider"
                  >
                    Handled At (IST, Auto on Handled)
                  </label>
                  <input
                    id="enquiry-handled-at"
                    type="datetime-local"
                    disabled={!canManage}
                    value={detailModal.handledAtInput}
                    onChange={(e) =>
                      setDetailModal((prev) => ({ ...prev, handledAtInput: e.target.value }))
                    }
                    className="datara-admin-input"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="enquiry-admin-notes"
                  className="da-text mb-1 block text-xs font-bold uppercase tracking-wider"
                >
                  Internal Admin Notes
                </label>
                <textarea
                  id="enquiry-admin-notes"
                  rows={3}
                  disabled={!canManage}
                  value={detailModal.adminNotes}
                  onChange={(e) =>
                    setDetailModal((prev) => ({ ...prev, adminNotes: e.target.value }))
                  }
                  placeholder="Record follow-up actions, contact person, or decision notes..."
                  className="datara-admin-textarea"
                />
              </div>

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setDetailModal((prev) => ({ ...prev, open: false, record: null }))
                  }
                  className="da-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded px-5 py-2 text-sm font-bold"
                >
                  Cancel
                </button>
                {canManage && (
                  <button
                    type="submit"
                    disabled={detailModal.saving}
                    className="da-btn-primary datara-mono-label inline-flex min-h-[44px] items-center justify-center rounded px-5 py-2 text-sm font-extrabold uppercase tracking-wider disabled:opacity-50"
                  >
                    {detailModal.saving ? 'Saving...' : 'Save Status & Notes'}
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </AdminDialog>

      <ConfirmDialog
        open={deleteDialog.open}
        title="Delete Enquiry?"
        message={`Permanently delete the ${deleteDialog.record?.enquiryType || ''} enquiry from "${
          deleteDialog.record?.name || ''
        }"?`}
        confirmLabel="Delete Enquiry"
        busy={deleteDialog.busy}
        errorMessage={deleteDialog.error}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialog({ open: false, record: null, busy: false, error: '' })}
      />
    </div>
  );
}
