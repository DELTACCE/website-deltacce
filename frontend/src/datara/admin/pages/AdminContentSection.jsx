import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Edit2,
  Eye,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  listAdminAwardCategories,
  listAdminEvents,
} from '../../../services/dataraAdminApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { CONTENT_ENTITIES, EDITOR_ALLOWED_STATUSES } from '../config/contentEntities';
import { formatKolkataDateTime, prettifyEnum } from '../utils/adminFormatters';
import {
  AdminAlert,
  AdminDialog,
  AdminSearchInput,
  AdminStatusBadge,
  ConfirmDialog,
  PaginationBar,
} from '../components/AdminUiPrimitives';
import AdminContentForm from '../components/AdminContentForm';
import MediaSlotManager from '../components/MediaSlotManager';

const PAGE_SIZE = 20;

function formatCellValue(col, row) {
  const value = row?.[col.key];
  if (col.type === 'status') {
    return <AdminStatusBadge value={value} />;
  }
  if (col.type === 'boolean') {
    return value ? (
      <span className="font-bold text-[#65A30D]">Yes</span>
    ) : (
      <span className="da-muted">No</span>
    );
  }
  if (col.type === 'datetime') {
    return <span className="whitespace-nowrap text-xs">{formatKolkataDateTime(value)}</span>;
  }
  if (col.type === 'enum') {
    return <span>{prettifyEnum(value)}</span>;
  }
  if (value === null || value === undefined || value === '') {
    return <span className="da-muted opacity-60">&mdash;</span>;
  }
  return <span>{String(value)}</span>;
}

export default function AdminContentSection({ role }) {
  const { entityKey } = useParams();
  const entityConfig = CONTENT_ENTITIES[entityKey];

  const [rows, setRows] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [lookups, setLookups] = useState({ events: [], awardCategories: [] });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [formModal, setFormModal] = useState({ open: false, record: null });
  const [detailModal, setDetailModal] = useState({ open: false, record: null });
  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    record: null,
    busy: false,
    error: '',
  });

  const canCreate = entityConfig?.requiresManageSettingsToWrite
    ? hasDataraPermission(role, DATARA_PERMISSIONS.SETTINGS_MANAGE)
    : hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_CREATE_DRAFT);
  const canDelete = entityConfig?.requiresManageSettingsToWrite
    ? hasDataraPermission(role, DATARA_PERMISSIONS.SETTINGS_MANAGE)
    : hasDataraPermission(role, DATARA_PERMISSIONS.CONTENT_DELETE);
  const canEditAnyRow = entityConfig?.requiresManageSettingsToWrite
    ? hasDataraPermission(role, DATARA_PERMISSIONS.SETTINGS_MANAGE)
    : true;

  useEffect(() => {
    setFilters({});
    setSearchQuery('');
    setPage(0);
    setToast(null);
    setFormModal({ open: false, record: null });
    setDetailModal({ open: false, record: null });
  }, [entityKey]);

  const loadLookups = useCallback(async () => {
    if (!entityConfig?.lookups?.length) {
      setLookups({ events: [], awardCategories: [] });
      return;
    }

    const next = { events: [], awardCategories: [] };
    if (entityConfig.lookups.includes('events')) {
      const res = await listAdminEvents({ limit: 100 });
      if (!res.error) next.events = res.data || [];
    }
    if (entityConfig.lookups.includes('awardCategories')) {
      const res = await listAdminAwardCategories({ limit: 100 });
      if (!res.error) next.awardCategories = res.data || [];
    }
    setLookups(next);
  }, [entityConfig]);

  const loadRows = useCallback(async () => {
    if (!entityConfig) return;
    setLoading(true);
    setError('');

    const apiFilters = {
      limit: PAGE_SIZE + 1,
      offset: page * PAGE_SIZE,
    };

    for (const [key, val] of Object.entries(filters)) {
      if (val === '' || val === undefined || val === null || val === false) continue;
      if (key === 'isPublic') {
        apiFilters.isPublic = val === 'true';
      } else {
        apiFilters[key] = val;
      }
    }

    const res = await entityConfig.api.list(apiFilters);
    setLoading(false);

    if (res.error) {
      setError(res.error.message || `Failed to load ${entityConfig.title}.`);
      setRows([]);
      setHasMore(false);
      return;
    }

    const items = res.data || [];
    setHasMore(items.length > PAGE_SIZE);
    setRows(items.slice(0, PAGE_SIZE));
  }, [entityConfig, filters, page]);

  useEffect(() => {
    loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !entityConfig?.searchFields?.length) return rows;
    return rows.filter((row) =>
      entityConfig.searchFields.some((field) =>
        String(row?.[field] || '').toLowerCase().includes(q)
      )
    );
  }, [rows, searchQuery, entityConfig]);

  if (!entityConfig) {
    return (
      <ErrorState
        title="Unknown Section"
        message={`Content module "${entityKey}" does not exist.`}
      />
    );
  }

  const canEditRow = (row) => {
    if (!canEditAnyRow) return false;
    if (role === 'editor' && entityConfig.hasStatusField) {
      return EDITOR_ALLOWED_STATUSES.includes(row.status);
    }
    return true;
  };

  const handleConfirmDelete = async () => {
    const target = deleteDialog.record;
    if (!target) return;
    setDeleteDialog((prev) => ({ ...prev, busy: true, error: '' }));

    const res = await entityConfig.api.remove(target.id);
    if (res.error) {
      setDeleteDialog((prev) => ({
        ...prev,
        busy: false,
        error: res.error.message || 'Unable to delete record.',
      }));
      return;
    }

    setDeleteDialog({ open: false, record: null, busy: false, error: '' });
    setToast({
      variant: 'success',
      message: `${entityConfig.singular} deleted successfully.`,
    });
    loadRows();
  };

  return (
    <div className="space-y-5">
      <div className="da-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
        <div>
          <h3 className="datara-heading da-text text-xl font-extrabold">
            {entityConfig.title}
          </h3>
          <p className="da-muted mt-1 text-xs">{entityConfig.description}</p>
          {role === 'editor' && (
            <p className="da-accent mt-1.5 text-xs font-semibold">
              {entityConfig.requiresManageSettingsToWrite
                ? 'Editor role: read-only access to public site settings.'
                : 'Editor role: you can create drafts and edit draft or unpublished records.'}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadRows}
            className="da-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded px-3.5 py-2 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={() => setFormModal({ open: true, record: null })}
              className="da-btn-primary datara-mono-label inline-flex min-h-[42px] items-center gap-2 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New {entityConfig.singular}
            </button>
          )}
        </div>
      </div>

      {toast && (
        <AdminAlert
          variant={toast.variant}
          message={toast.message}
          onDismiss={() => setToast(null)}
        />
      )}

      <section
        aria-label="Filter and search controls"
        className="da-panel flex flex-wrap items-end gap-3 rounded-lg p-4"
      >
        <AdminSearchInput
          id={`search-${entityKey}`}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={`Search ${entityConfig.title.toLowerCase()}...`}
        />

        {(entityConfig.filterFields || []).map((f) => {
          const filterId = `filter-${entityKey}-${f.name}`;
          if (f.type === 'checkbox') {
            return (
              <label
                key={f.name}
                htmlFor={filterId}
                className="da-inset flex min-h-[44px] items-center gap-2 rounded border-2 border-[var(--da-border)] px-3 py-2 text-xs font-bold cursor-pointer"
              >
                <input
                  id={filterId}
                  type="checkbox"
                  checked={Boolean(filters[f.name])}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.checked }));
                  }}
                  className="h-4 w-4 accent-[#5B1E84]"
                />
                {f.label}
              </label>
            );
          }

          return (
            <div key={f.name} className="min-w-[165px]">
              <label
                htmlFor={filterId}
                className="da-muted mb-1 block text-[11px] font-bold uppercase tracking-wider"
              >
                {f.label}
              </label>
              {f.type === 'select' ? (
                <select
                  id={filterId}
                  value={filters[f.name] ?? ''}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                  }}
                  className="datara-admin-select"
                >
                  <option value="">All</option>
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {prettifyEnum(opt)}
                    </option>
                  ))}
                </select>
              ) : f.type === 'select-boolean' ? (
                <select
                  id={filterId}
                  value={filters[f.name] ?? ''}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                  }}
                  className="datara-admin-select"
                >
                  <option value="">All</option>
                  {f.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : f.type === 'lookup-event' ? (
                <select
                  id={filterId}
                  value={filters[f.name] ?? ''}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                  }}
                  className="datara-admin-select"
                >
                  <option value="">All Events</option>
                  {(lookups.events || []).map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              ) : f.type === 'lookup-award-category' ? (
                <select
                  id={filterId}
                  value={filters[f.name] ?? ''}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                  }}
                  className="datara-admin-select"
                >
                  <option value="">All Categories</option>
                  {(lookups.awardCategories || []).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  id={filterId}
                  type="text"
                  placeholder={f.placeholder || ''}
                  value={filters[f.name] ?? ''}
                  onChange={(e) => {
                    setPage(0);
                    setFilters((prev) => ({ ...prev, [f.name]: e.target.value }));
                  }}
                  className="datara-admin-input"
                />
              )}
            </div>
          );
        })}
      </section>

      {loading ? (
        <LoadingState message={`Loading ${entityConfig.title.toLowerCase()}...`} />
      ) : error ? (
        <ErrorState
          title={`Unable to load ${entityConfig.title}`}
          message={error}
          onRetry={loadRows}
        />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          title={`No ${entityConfig.title} Found`}
          description="Try clearing active filters or create a new record."
          action={
            canCreate ? (
              <button
                type="button"
                onClick={() => setFormModal({ open: true, record: null })}
                className="da-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create {entityConfig.singular}
              </button>
            ) : null
          }
        />
      ) : (
        <div>
          <div
            tabIndex={0}
            role="region"
            aria-label={`${entityConfig.title} list`}
            className="datara-admin-table-region"
          >
            <table className="datara-admin-table">
              <thead>
                <tr>
                  {entityConfig.columns.map((col) => (
                    <th key={col.key} scope="col">
                      {col.label}
                    </th>
                  ))}
                  <th scope="col" className="text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const editable = canEditRow(row);
                  return (
                    <tr key={row.id}>
                      {entityConfig.columns.map((col) =>
                        col.primary ? (
                          <th key={col.key} scope="row" className="da-text font-bold">
                            {formatCellValue(col, row)}
                          </th>
                        ) : (
                          <td key={col.key} data-label={col.label}>
                            {formatCellValue(col, row)}
                          </td>
                        )
                      )}
                      <td data-label="Actions" className="text-right whitespace-nowrap">
                        <div className="inline-flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailModal({ open: true, record: row })}
                            className="da-btn-secondary inline-flex min-h-[36px] items-center gap-1 rounded px-2.5 py-1 text-xs font-bold"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            View
                          </button>
                          {editable && (
                            <button
                              type="button"
                              onClick={() => setFormModal({ open: true, record: row })}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--da-border)] bg-[#F5E11B] px-2.5 py-1 text-xs font-bold text-[#14091E] hover:bg-[#E61C7A] hover:text-white"
                            >
                              <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Edit
                            </button>
                          )}
                          {canDelete && (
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
                  );
                })}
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
        open={formModal.open}
        onClose={() => setFormModal({ open: false, record: null })}
        title={
          formModal.record
            ? `Edit ${entityConfig.singular}`
            : `Create ${entityConfig.singular}`
        }
        subtitle={
          formModal.record?.id
            ? `Record ID: ${formModal.record.id}`
            : 'New draft records remain hidden from public pages until published.'
        }
        maxWidthClass="w-full max-w-3xl"
      >
        {formModal.open && (
          <AdminContentForm
            key={formModal.record?.id || `new-${entityConfig.key}`}
            entityConfig={entityConfig}
            record={formModal.record}
            lookups={lookups}
            role={role}
            onSaved={(savedRow, wasCreate) => {
              setToast({
                variant: 'success',
                message: wasCreate
                  ? `${entityConfig.singular} created.`
                  : `${entityConfig.singular} updated.`,
              });
              setFormModal({ open: false, record: null });
              loadRows();
              if (entityConfig.key === 'events' || entityConfig.key === 'award-categories') {
                loadLookups();
              }
            }}
            onMediaUpdated={() => loadRows()}
            onCancel={() => setFormModal({ open: false, record: null })}
          />
        )}
      </AdminDialog>

      <AdminDialog
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, record: null })}
        title={`${entityConfig.singular} Details`}
        subtitle={detailModal.record?.id}
        maxWidthClass="w-full max-w-2xl"
        dismissOnBackdrop
      >
        {detailModal.open && detailModal.record && (
          <div className="space-y-5">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Object.entries(detailModal.record).map(([key, val]) => (
                <div key={key} className="da-inset rounded border p-2.5">
                  <dt className="da-muted text-[10px] font-bold uppercase tracking-wider">
                    {key}
                  </dt>
                  <dd className="da-text mt-1 break-words text-xs font-medium">
                    {val === null || val === undefined || val === ''
                      ? '—'
                      : typeof val === 'object'
                      ? JSON.stringify(val)
                      : String(val)}
                  </dd>
                </div>
              ))}
            </dl>
            {(entityConfig.mediaSlots || []).length > 0 && (
              <div className="da-divider space-y-3 border-t pt-4">
                {entityConfig.mediaSlots.map((slotCfg) => (
                  <MediaSlotManager
                    key={slotCfg.slot}
                    entityType={slotCfg.entityType}
                    entityId={detailModal.record.id}
                    slot={slotCfg.slot}
                    label={slotCfg.label}
                    bucketColumn={slotCfg.bucketCol}
                    pathColumn={slotCfg.pathCol}
                    externalUrlColumn={slotCfg.externalCol}
                    record={detailModal.record}
                    role={role}
                    onUpdated={(updated) => {
                      if (updated) {
                        // Partial row from the media function: merge, don't replace.
                        setDetailModal((prev) => ({
                          open: true,
                          record: { ...prev.record, ...updated },
                        }));
                      }
                      loadRows();
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </AdminDialog>

      <ConfirmDialog
        open={deleteDialog.open}
        title={`Delete ${entityConfig.singular}?`}
        message={`Are you sure you want to delete "${
          deleteDialog.record?.title ||
          deleteDialog.record?.name ||
          deleteDialog.record?.setting_key ||
          deleteDialog.record?.id ||
          ''
        }"? Records referenced by child items cannot be removed until unlinked.`}
        confirmLabel="Delete Permanently"
        busy={deleteDialog.busy}
        errorMessage={deleteDialog.error}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialog({ open: false, record: null, busy: false, error: '' })}
      />
    </div>
  );
}
