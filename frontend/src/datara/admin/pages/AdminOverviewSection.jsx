import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Image,
  Mail,
  Megaphone,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import {
  listAdminAnnouncements,
  listAdminEvents,
  listEnquiries,
} from '../../../services/dataraAdminApi';
import { DATARA_PERMISSIONS, hasDataraPermission } from '../../../services/dataraAuth';
import LoadingState from '../../components/LoadingState';
import ErrorState from '../../components/ErrorState';
import { AdminAlert, AdminStatusBadge } from '../components/AdminUiPrimitives';
import { formatKolkataDateTime } from '../utils/adminFormatters';

export default function AdminOverviewSection({ role, adminProfile }) {
  const canReadEnquiries = hasDataraPermission(role, DATARA_PERMISSIONS.ENQUIRIES_READ);
  const canReadAuditLogs = hasDataraPermission(role, DATARA_PERMISSIONS.AUDIT_LOGS_READ);
  const canManageAdmins = hasDataraPermission(role, DATARA_PERMISSIONS.ADMINS_MANAGE);
  const canManageSettings = hasDataraPermission(role, DATARA_PERMISSIONS.SETTINGS_MANAGE);

  const [state, setState] = useState({
    loading: true,
    error: null,
    partialWarnings: [],
    events: [],
    announcements: [],
    enquiries: [],
  });

  const loadDashboard = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null, partialWarnings: [] }));

    const [eventsRes, announcementsRes, enquiriesRes] = await Promise.all([
      listAdminEvents({ limit: 100 }),
      listAdminAnnouncements({ limit: 100 }),
      canReadEnquiries ? listEnquiries({ limit: 100 }) : Promise.resolve({ data: [], error: null }),
    ]);

    if (eventsRes.error && announcementsRes.error) {
      setState({
        loading: false,
        error: eventsRes.error.message || 'Unable to load dashboard summary.',
        partialWarnings: [],
        events: [],
        announcements: [],
        enquiries: [],
      });
      return;
    }

    const warnings = [];
    if (eventsRes.error) warnings.push(`Events summary unavailable: ${eventsRes.error.message}`);
    if (announcementsRes.error) warnings.push(`Announcements summary unavailable: ${announcementsRes.error.message}`);
    if (canReadEnquiries && enquiriesRes.error) {
      warnings.push(`Enquiries summary unavailable: ${enquiriesRes.error.message}`);
    }

    setState({
      loading: false,
      error: null,
      partialWarnings: warnings,
      events: eventsRes.data || [],
      announcements: announcementsRes.data || [],
      enquiries: enquiriesRes.data || [],
    });
  }, [canReadEnquiries]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (state.loading) {
    return <LoadingState message="Loading DATARA operations overview..." />;
  }

  if (state.error) {
    return (
      <ErrorState
        title="Overview Unavailable"
        message={state.error}
        onRetry={loadDashboard}
      />
    );
  }

  const totalEvents = state.events.length;
  const publishedEvents = state.events.filter((e) => e.status === 'published').length;
  const draftEvents = state.events.filter((e) => e.status === 'draft').length;
  const totalAnnouncements = state.announcements.length;
  const newEnquiriesCount = state.enquiries.filter((e) => e.status === 'new').length;
  const recentEnquiries = state.enquiries.slice(0, 5);

  const stats = [
    {
      label: 'Total Events',
      value: totalEvents,
      accent: 'bg-[#F5E11B] text-[#14091E]',
      to: '/datara/admin/content/events',
    },
    {
      label: 'Published Events',
      value: publishedEvents,
      accent: 'bg-[#9AC21E] text-[#14091E]',
      to: '/datara/admin/content/events',
    },
    {
      label: 'Draft Events',
      value: draftEvents,
      accent: 'da-inset',
      to: '/datara/admin/content/events',
    },
    {
      label: 'Announcements',
      value: totalAnnouncements,
      accent: 'da-surface',
      to: '/datara/admin/content/announcements',
    },
  ];

  if (canReadEnquiries) {
    stats.push({
      label: 'New Enquiries',
      value: newEnquiriesCount,
      accent: 'bg-[#E61C7A] text-white',
      to: '/datara/admin/enquiries',
    });
  }

  const quickLinks = [
    { to: '/datara/admin/content/events', label: 'Manage Events', icon: Sparkles },
    { to: '/datara/admin/content/schedules', label: 'Event Schedules', icon: Calendar },
    { to: '/datara/admin/content/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/datara/admin/content/gallery', label: 'Gallery Items', icon: Image },
    { to: '/datara/admin/media', label: 'Upload & Promote Media', icon: UploadCloud },
    {
      to: '/datara/admin/content/site-settings',
      label: canManageSettings ? 'Site Settings' : 'Public Site Settings',
      icon: Settings,
    },
  ];

  if (canReadEnquiries) {
    quickLinks.push({ to: '/datara/admin/enquiries', label: 'Enquiry Inbox', icon: Mail });
  }
  if (canReadAuditLogs) {
    quickLinks.push({ to: '/datara/admin/audit-logs', label: 'Audit Logs', icon: ScrollText });
  }
  if (canManageAdmins) {
    quickLinks.push({ to: '/datara/admin/admins', label: 'Admin Allowlist', icon: ShieldCheck });
  }

  return (
    <div className="space-y-6">
      <div className="da-card flex flex-wrap items-center justify-between gap-4 rounded-lg p-5">
        <div>
          <p className="da-muted text-sm">
            Signed in as{' '}
            <span className="da-text font-bold">
              {adminProfile?.fullName || adminProfile?.email}
            </span>
          </p>
          <p className="da-muted mt-1 text-xs">
            {role === 'editor'
              ? 'Editor access: manage drafts, upload staging media, and review public site settings.'
              : role === 'admin'
              ? 'Admin access: publish content, manage schedules, promote media, handle enquiries, and review audit logs.'
              : 'Super Admin access: full content, media, enquiry, audit log, and administrator allowlist control.'}
          </p>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="da-btn-secondary inline-flex min-h-[42px] items-center gap-2 rounded px-4 py-2 text-xs font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh Stats
        </button>
      </div>

      {state.partialWarnings.length > 0 && (
        <AdminAlert
          variant="warning"
          title="Partial Data Notice"
          message={state.partialWarnings.join(' ')}
        />
      )}

      <section aria-label="Summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className={`rounded-lg border-2 border-[var(--da-border)] p-4 shadow-[4px_4px_0_var(--da-shadow)] transition-transform hover:-translate-y-0.5 ${card.accent}`}
          >
            <p className="datara-mono-label text-[11px] font-bold uppercase tracking-wider opacity-85">
              {card.label}
            </p>
            <p className="datara-display mt-2 text-3xl font-extrabold">{card.value}</p>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="da-card rounded-lg p-5">
          <h3 className="datara-heading da-text text-base font-extrabold">
            Quick Management Navigation
          </h3>
          <p className="da-muted mt-1 text-xs">
            Jump directly to your authorized DATARA modules.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="da-inset flex min-h-[46px] items-center justify-between gap-2 rounded border-2 border-[var(--da-border)] px-3.5 py-2 text-sm font-bold hover:!bg-[#F5E11B] hover:!text-[#14091E]"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="da-accent h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </section>

        {canReadEnquiries && (
          <section className="da-card rounded-lg p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="datara-heading da-text text-base font-extrabold">
                  Recent Enquiries
                </h3>
                <p className="da-muted mt-1 text-xs">
                  Latest contact &amp; sponsorship submissions.
                </p>
              </div>
              <Link
                to="/datara/admin/enquiries"
                className="da-accent text-xs font-bold hover:text-[#E61C7A]"
              >
                View All &rarr;
              </Link>
            </div>

            {recentEnquiries.length === 0 ? (
              <p className="da-inset da-muted mt-4 rounded border border-dashed px-4 py-6 text-center text-xs">
                No enquiries recorded yet.
              </p>
            ) : (
              <ul className="da-divider mt-4 divide-y">
                {recentEnquiries.map((item) => (
                  <li key={item.id} className="da-divider flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="da-text truncate text-sm font-bold">
                        {item.name}
                      </p>
                      <p className="da-muted truncate text-xs">
                        {item.enquiryType === 'sponsorship'
                          ? item.organisation || 'Sponsorship enquiry'
                          : item.subject || 'General contact'}
                      </p>
                      <p className="da-muted mt-0.5 text-[11px]">
                        {formatKolkataDateTime(item.createdAt)}
                      </p>
                    </div>
                    <AdminStatusBadge value={item.status} className="shrink-0" />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
