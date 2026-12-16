import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import DataraAdminGuard from './components/DataraAdminGuard';
import DataraAdminLayout from './components/DataraAdminLayout';
import { CONTENT_ENTITIES } from './config/contentEntities';
import AdminOverviewSection from './pages/AdminOverviewSection';
import AdminContentSection from './pages/AdminContentSection';
import AdminMediaSection from './pages/AdminMediaSection';
import AdminEnquiriesSection from './pages/AdminEnquiriesSection';
import AdminAuditLogsSection from './pages/AdminAuditLogsSection';
import AdminUsersSection from './pages/AdminUsersSection';
import AdminEventBuilderPage from './builder/AdminEventBuilderPage';

function resolvePageTitle(pathname) {
  if (/\/events\/[^/]+\/builder(?:\/|$)/.test(pathname)) return 'Event Builder';
  if (pathname.endsWith('/enquiries')) return 'Enquiries Inbox';
  if (pathname.endsWith('/audit-logs')) return 'Audit Logs';
  if (pathname.endsWith('/admins')) return 'Admin Allowlist';
  if (pathname.endsWith('/media')) return 'Media Manager';

  const contentMatch = pathname.match(/\/content\/([^/]+)$/);
  if (contentMatch && CONTENT_ENTITIES[contentMatch[1]]) {
    return CONTENT_ENTITIES[contentMatch[1]].title;
  }
  return 'Dashboard Overview';
}

/**
 * Guarded router shell mounted at /datara/admin/*.
 */
export default function DataraAdminWorkspace() {
  const location = useLocation();
  const pageTitle = resolvePageTitle(location.pathname);

  return (
    <DataraAdminGuard>
      {({ role, adminProfile, refreshAdmin }) => (
        <DataraAdminLayout
          role={role}
          adminProfile={adminProfile}
          pageTitle={pageTitle}
        >
          <Routes>
            <Route
              index
              element={
                <AdminOverviewSection role={role} adminProfile={adminProfile} />
              }
            />
            <Route
              path="events/:eventId/builder/*"
              element={<AdminEventBuilderPage role={role} />}
            />
            <Route
              path="content/:entityKey"
              element={<AdminContentSection role={role} />}
            />
            <Route
              path="media"
              element={<AdminMediaSection role={role} />}
            />
            <Route
              path="enquiries"
              element={<AdminEnquiriesSection role={role} />}
            />
            <Route
              path="audit-logs"
              element={<AdminAuditLogsSection role={role} />}
            />
            <Route
              path="admins"
              element={
                <AdminUsersSection
                  role={role}
                  adminProfile={adminProfile}
                  refreshAdmin={refreshAdmin}
                />
              }
            />
            <Route path="*" element={<Navigate to="/datara/admin" replace />} />
          </Routes>
        </DataraAdminLayout>
      )}
    </DataraAdminGuard>
  );
}
