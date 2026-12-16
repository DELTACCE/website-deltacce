import React, { useCallback, useEffect, useState } from 'react';
import { Edit2, RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  createDataraAdmin,
  deleteDataraAdmin,
  listDataraAdmins,
  updateDataraAdmin,
} from '../../../services/dataraAdminApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { formatKolkataDateTime } from '../utils/adminFormatters';
import {
  AdminAlert,
  AdminDialog,
  AdminStatusBadge,
  ConfirmDialog,
} from '../components/AdminUiPrimitives';

const ADMIN_ROLES = ['editor', 'admin', 'super_admin'];
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function AdminUsersSection({ role, adminProfile, refreshAdmin }) {
  const canManageAdmins = hasDataraPermission(role, DATARA_PERMISSIONS.ADMINS_MANAGE);

  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    userId: '',
    email: '',
    fullName: '',
    role: 'editor',
  });
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editModal, setEditModal] = useState({
    open: false,
    target: null,
    email: '',
    fullName: '',
    role: 'editor',
    isActive: true,
    busy: false,
    error: '',
  });

  const [deleteDialog, setDeleteDialog] = useState({
    open: false,
    target: null,
    busy: false,
    error: '',
  });

  const loadAdmins = useCallback(async () => {
    if (!canManageAdmins) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    const res = await listDataraAdmins();
    setLoading(false);
    if (res.error) {
      setError(res.error.message || 'Unable to load DATARA administrators.');
      setAdmins([]);
      return;
    }
    setAdmins(res.data || []);
  }, [canManageAdmins]);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  if (!canManageAdmins) {
    return (
      <AdminAlert
        variant="error"
        title="Super Admin Access Required"
        message="Managing the DATARA administrator allowlist is restricted to active super_admin accounts."
      />
    );
  }

  const handleCreateSubmit = async (event) => {
    event.preventDefault();
    setCreateError('');

    const trimmedUid = createForm.userId.trim();
    const trimmedEmail = createForm.email.trim().toLowerCase();
    const trimmedName = createForm.fullName.trim();

    if (!UUID_PATTERN.test(trimmedUid)) {
      setCreateError('Enter a valid Supabase Auth user UUID.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmedEmail)) {
      setCreateError('Enter a valid email address.');
      return;
    }
    if (!trimmedName || trimmedName.length > 150) {
      setCreateError('Full name is required (max 150 characters).');
      return;
    }

    setCreateBusy(true);
    const res = await createDataraAdmin({
      userId: trimmedUid,
      email: trimmedEmail,
      fullName: trimmedName,
      role: createForm.role,
    });
    setCreateBusy(false);

    if (res.error) {
      setCreateError(res.error.message || 'Unable to add administrator.');
      return;
    }

    setCreateOpen(false);
    setCreateForm({ userId: '', email: '', fullName: '', role: 'editor' });
    setToast({ variant: 'success', message: 'Administrator added to DATARA allowlist.' });
    loadAdmins();
  };

  const openEditModal = (row) => {
    setEditModal({
      open: true,
      target: row,
      email: row.email || '',
      fullName: row.full_name || '',
      role: row.role || 'editor',
      isActive: Boolean(row.is_active),
      busy: false,
      error: '',
    });
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!editModal.target) return;
    setEditModal((prev) => ({ ...prev, busy: true, error: '' }));

    const res = await updateDataraAdmin(editModal.target.user_id, {
      email: editModal.email.trim().toLowerCase(),
      fullName: editModal.fullName.trim(),
      role: editModal.role,
      isActive: editModal.isActive,
    });

    if (res.error) {
      setEditModal((prev) => ({
        ...prev,
        busy: false,
        error: res.error.message || 'Unable to update administrator.',
      }));
      return;
    }

    const updatedSelf = editModal.target.user_id === adminProfile?.userId;
    setEditModal({
      open: false,
      target: null,
      email: '',
      fullName: '',
      role: 'editor',
      isActive: true,
      busy: false,
      error: '',
    });
    setToast({ variant: 'success', message: 'Administrator profile and role updated.' });
    await loadAdmins();
    if (updatedSelf) {
      refreshAdmin?.();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteDialog.target) return;
    setDeleteDialog((prev) => ({ ...prev, busy: true, error: '' }));

    const res = await deleteDataraAdmin(deleteDialog.target.user_id);
    if (res.error) {
      setDeleteDialog((prev) => ({
        ...prev,
        busy: false,
        error: res.error.message || 'Unable to remove administrator.',
      }));
      return;
    }

    const deletedSelf = deleteDialog.target.user_id === adminProfile?.userId;
    setDeleteDialog({ open: false, target: null, busy: false, error: '' });
    setToast({ variant: 'success', message: 'Administrator removed from allowlist.' });
    await loadAdmins();
    if (deletedSelf) {
      refreshAdmin?.();
    }
  };

  return (
    <div className="space-y-5">
      <div className="da-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
        <div>
          <h3 className="da-text datara-heading text-xl font-extrabold">
            Administrator Allowlist
          </h3>
          <p className="da-muted mt-1 text-xs">
            Add existing Supabase Auth users, adjust DATARA roles, or deactivate accounts. Database triggers prevent modifying user UUIDs or removing the last active super_admin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadAdmins}
            className="da-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded px-3.5 py-2 text-xs font-bold"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateError('');
              setCreateOpen(true);
            }}
            className="da-btn-primary datara-mono-label inline-flex min-h-[42px] items-center gap-2 rounded px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Add Admin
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

      {loading ? (
        <LoadingState message="Loading administrator allowlist..." />
      ) : error ? (
        <ErrorState title="Unable to Load Admins" message={error} onRetry={loadAdmins} />
      ) : admins.length === 0 ? (
        <EmptyState title="No Administrators Listed" description="Add an existing Supabase Auth user." />
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-label="DATARA administrators"
          className="datara-admin-table-region"
        >
          <table className="datara-admin-table">
            <thead>
              <tr>
                <th scope="col">Administrator</th>
                <th scope="col">Auth User ID</th>
                <th scope="col">Role</th>
                <th scope="col">Active</th>
                <th scope="col">Updated (IST)</th>
                <th scope="col" className="text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {admins.map((row) => {
                const isCurrentUser = row.user_id === adminProfile?.userId;
                return (
                  <tr key={row.user_id}>
                    <th scope="row" className="da-text font-bold">
                      <div className="flex items-center gap-1.5">
                        <span>{row.full_name}</span>
                        {isCurrentUser && (
                          <span className="da-badge-muted rounded px-1.5 py-0.5 text-[10px] font-bold uppercase">
                            You
                          </span>
                        )}
                      </div>
                      <div className="da-muted text-xs font-normal">{row.email}</div>
                    </th>
                    <td data-label="Auth User ID" className="da-muted font-mono text-xs">
                      {row.user_id}
                    </td>
                    <td data-label="Role">
                      <AdminStatusBadge value={row.role} />
                    </td>
                    <td data-label="Active">
                      <AdminStatusBadge
                        value={row.is_active ? 'active' : 'inactive'}
                        label={row.is_active ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td data-label="Updated (IST)" className="whitespace-nowrap text-xs">
                      {formatKolkataDateTime(row.updated_at)}
                    </td>
                    <td data-label="Actions" className="text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="da-btn-primary inline-flex min-h-[36px] items-center gap-1 rounded px-2.5 py-1 text-xs font-bold shadow-none"
                        >
                          <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteDialog({
                              open: true,
                              target: row,
                              busy: false,
                              error: '',
                            })
                          }
                          className="da-btn-danger inline-flex min-h-[36px] items-center gap-1 rounded px-2.5 py-1 text-xs font-bold"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminDialog
        open={createOpen}
        onClose={() => !createBusy && setCreateOpen(false)}
        title="Add DATARA Administrator"
        subtitle="The Auth user must already exist in Supabase Authentication (auth.users)."
        maxWidthClass="w-full max-w-lg"
      >
        <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
          {createError && (
            <AdminAlert
              variant="error"
              message={createError}
              onDismiss={() => setCreateError('')}
            />
          )}

          <div>
            <label
              htmlFor="new-admin-uid"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Existing Auth User UUID *
            </label>
            <input
              id="new-admin-uid"
              type="text"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              value={createForm.userId}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, userId: e.target.value }))
              }
              className="datara-admin-input font-mono text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="new-admin-email"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Email Address *
            </label>
            <input
              id="new-admin-email"
              type="email"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={createForm.email}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, email: e.target.value }))
              }
              className="datara-admin-input"
            />
          </div>

          <div>
            <label
              htmlFor="new-admin-name"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Full Name *
            </label>
            <input
              id="new-admin-name"
              type="text"
              required
              maxLength={150}
              value={createForm.fullName}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, fullName: e.target.value }))
              }
              className="datara-admin-input"
            />
          </div>

          <div>
            <label
              htmlFor="new-admin-role"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Assigned Role *
            </label>
            <select
              id="new-admin-role"
              value={createForm.role}
              onChange={(e) =>
                setCreateForm((prev) => ({ ...prev, role: e.target.value }))
              }
              className="datara-admin-select"
            >
              {ADMIN_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={createBusy}
              onClick={() => setCreateOpen(false)}
              className="da-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded px-4 py-2 text-sm font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createBusy}
              className="da-btn-primary datara-mono-label inline-flex min-h-[44px] items-center justify-center gap-2 rounded px-5 py-2 text-sm font-extrabold uppercase disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {createBusy ? 'Adding...' : 'Grant Access'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <AdminDialog
        open={editModal.open}
        onClose={() => !editModal.busy && setEditModal((prev) => ({ ...prev, open: false }))}
        title={`Edit Administrator — ${editModal.target?.full_name || ''}`}
        subtitle={editModal.target ? `User UUID: ${editModal.target.user_id} (immutable)` : ''}
        maxWidthClass="w-full max-w-lg"
      >
        <form onSubmit={handleEditSubmit} noValidate className="space-y-4">
          {editModal.error && (
            <AdminAlert
              variant="error"
              message={editModal.error}
              onDismiss={() => setEditModal((prev) => ({ ...prev, error: '' }))}
            />
          )}

          <div>
            <label
              htmlFor="edit-admin-email"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Email Address *
            </label>
            <input
              id="edit-admin-email"
              type="email"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={editModal.email}
              onChange={(e) =>
                setEditModal((prev) => ({ ...prev, email: e.target.value }))
              }
              className="datara-admin-input"
            />
          </div>

          <div>
            <label
              htmlFor="edit-admin-name"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Full Name *
            </label>
            <input
              id="edit-admin-name"
              type="text"
              required
              maxLength={150}
              value={editModal.fullName}
              onChange={(e) =>
                setEditModal((prev) => ({ ...prev, fullName: e.target.value }))
              }
              className="datara-admin-input"
            />
          </div>

          <div>
            <label
              htmlFor="edit-admin-role"
              className="da-text mb-1 block text-xs font-bold uppercase"
            >
              Role *
            </label>
            <select
              id="edit-admin-role"
              value={editModal.role}
              onChange={(e) =>
                setEditModal((prev) => ({ ...prev, role: e.target.value }))
              }
              className="datara-admin-select"
            >
              {ADMIN_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <label
            htmlFor="edit-admin-active"
            className="da-inset flex min-h-[44px] cursor-pointer items-center gap-3 rounded px-3.5 py-2"
          >
            <input
              id="edit-admin-active"
              type="checkbox"
              checked={editModal.isActive}
              onChange={(e) =>
                setEditModal((prev) => ({ ...prev, isActive: e.target.checked }))
              }
              className="h-5 w-5 accent-[#5B1E84]"
            />
            <span className="da-text text-sm font-bold">
              Account Active (Inactive accounts cannot enter dashboard)
            </span>
          </label>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={editModal.busy}
              onClick={() => setEditModal((prev) => ({ ...prev, open: false }))}
              className="da-btn-secondary inline-flex min-h-[44px] items-center justify-center rounded px-4 py-2 text-sm font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={editModal.busy}
              className="da-btn-primary datara-mono-label inline-flex min-h-[44px] items-center justify-center rounded px-5 py-2 text-sm font-extrabold uppercase disabled:opacity-50"
            >
              {editModal.busy ? 'Saving...' : 'Update Administrator'}
            </button>
          </div>
        </form>
      </AdminDialog>

      <ConfirmDialog
        open={deleteDialog.open}
        title="Remove Administrator?"
        message={`Revoke DATARA admin access for "${
          deleteDialog.target?.full_name || deleteDialog.target?.email || ''
        }" (${deleteDialog.target?.role || ''})? Note: the last active super_admin cannot be deleted.`}
        confirmLabel="Remove Access"
        busy={deleteDialog.busy}
        errorMessage={deleteDialog.error}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteDialog({ open: false, target: null, busy: false, error: '' })}
      />
    </div>
  );
}
