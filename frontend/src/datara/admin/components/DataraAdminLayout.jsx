import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Calendar,
  ExternalLink,
  Image,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  Mic2,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { DATARA_PERMISSIONS, hasDataraPermission, signOutDataraAdmin } from '../../../services/dataraAuth';
import { useDataraAdminTheme } from '../utils/adminTheme';
import { AdminStatusBadge, AdminThemeToggle } from './AdminUiPrimitives';
import '../../styles/datara.css';
import '../dataraAdmin.css';

function buildNavGroups(role) {
  const workspace = [
    { to: '/datara/admin', end: true, label: 'Overview', icon: LayoutDashboard },
    { to: '/datara/admin/media', label: 'Media Manager', icon: UploadCloud },
  ];

  const content = [
    {
      to: '/datara/admin/content/events',
      activeMatchPrefix: '/datara/admin/events/',
      label: 'Events',
      icon: Sparkles,
    },
    { to: '/datara/admin/content/schedules', label: 'Schedules', icon: Calendar },
    { to: '/datara/admin/content/announcements', label: 'Announcements', icon: Megaphone },
    { to: '/datara/admin/content/partners', label: 'Partners & Sponsors', icon: Users },
    { to: '/datara/admin/content/gallery', label: 'Gallery', icon: Image },
    { to: '/datara/admin/content/award-categories', label: 'Award Categories', icon: Award },
    { to: '/datara/admin/content/awardees', label: 'Awardees', icon: Trophy },
    { to: '/datara/admin/content/artists', label: 'Pro Show Artists', icon: Mic2 },
    { to: '/datara/admin/content/site-settings', label: 'Site Settings', icon: Settings },
  ];

  const governance = [];
  if (hasDataraPermission(role, DATARA_PERMISSIONS.ENQUIRIES_READ)) {
    governance.push({ to: '/datara/admin/enquiries', label: 'Enquiries', icon: Mail });
  }
  if (hasDataraPermission(role, DATARA_PERMISSIONS.AUDIT_LOGS_READ)) {
    governance.push({ to: '/datara/admin/audit-logs', label: 'Audit Logs', icon: ScrollText });
  }
  if (hasDataraPermission(role, DATARA_PERMISSIONS.ADMINS_MANAGE)) {
    governance.push({ to: '/datara/admin/admins', label: 'Admin Allowlist', icon: ShieldCheck });
  }

  return [
    { title: 'Workspace', items: workspace },
    { title: 'Content Modules', items: content },
    ...(governance.length > 0 ? [{ title: 'Operations & Access', items: governance }] : []),
  ];
}

function SidebarNavContent({ groups, adminProfile, role, onNavigate, onSignOut, signingOut }) {
  const { pathname } = useLocation();
  return (
    <div className="flex h-full flex-col bg-[var(--da-sidebar-bg)] text-white">
      <div className="border-b border-white/15 px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="datara-mono-label text-[10px] font-bold uppercase tracking-[0.2em] text-[#F5E11B]">
              DATARA &apos;27
            </p>
            <h1 className="datara-heading text-lg font-extrabold tracking-tight text-white">
              Admin Console
            </h1>
          </div>
          <AdminStatusBadge value={role} />
        </div>
        <p className="mt-2 truncate text-xs text-white/70" title={adminProfile?.email || ''}>
          {adminProfile?.fullName || adminProfile?.email || 'Authenticated Admin'}
        </p>
      </div>

      <nav aria-label="DATARA admin navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group.title}>
            <p className="datara-mono-label px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-white/50">
              {group.title}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const extraActive = item.activeMatchPrefix
                  ? pathname.startsWith(item.activeMatchPrefix)
                  : false;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        `flex min-h-[42px] items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                          isActive || extraActive
                            ? 'bg-[#F5E11B] text-[#14091E] shadow-[2px_2px_0_#E61C7A]'
                            : 'text-white/85 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/15 p-3 space-y-2">
        <Link
          to="/datara"
          className="flex min-h-[40px] items-center justify-between rounded-md border border-white/20 px-3 py-2 text-xs font-semibold text-white/85 hover:bg-white/10 hover:text-white"
        >
          <span>View Public DATARA</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <button
          type="button"
          disabled={signingOut}
          onClick={onSignOut}
          className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border-2 border-[#E61C7A] bg-[#E61C7A]/20 px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#E61C7A] disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {signingOut ? 'Signing out...' : 'Sign Out'}
        </button>
      </div>
    </div>
  );
}

/**
 * Operational admin shell matching DATARA visual tokens without touching public navigation.
 */
export default function DataraAdminLayout({
  adminProfile,
  role,
  pageTitle = 'Dashboard',
  children,
}) {
  const navigate = useNavigate();
  const drawerRef = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const { theme, toggleTheme } = useDataraAdminTheme();

  const navGroups = buildNavGroups(role);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${pageTitle} | DATARA '27 Admin`;
    document.body.classList.remove('has-custom-cursor');
    document.documentElement.classList.add('datara-html');

    return () => {
      document.title = previousTitle;
      document.documentElement.classList.remove('datara-html');
    };
  }, [pageTitle]);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;
    if (drawerOpen) {
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (typeof dialog.close === 'function') {
      if (dialog.open) dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }, [drawerOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOutDataraAdmin();
    setSigningOut(false);
    navigate('/datara/admin/login', { replace: true });
  };

  return (
    <div
      data-testid="datara-admin-shell"
      data-datara-admin-theme={theme}
      className="datara-root datara-admin-shell min-h-screen flex"
    >
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-screen border-r-2 border-[var(--da-border)]">
        <SidebarNavContent
          groups={navGroups}
          adminProfile={adminProfile}
          role={role}
          onNavigate={undefined}
          onSignOut={handleSignOut}
          signingOut={signingOut}
        />
      </aside>

      <dialog
        ref={drawerRef}
        aria-label="Mobile navigation drawer"
        onCancel={(e) => {
          e.preventDefault();
          setDrawerOpen(false);
        }}
        onClick={(e) => {
          if (e.target === drawerRef.current) setDrawerOpen(false);
        }}
        className="datara-admin-drawer lg:hidden"
      >
        <div className="relative h-full">
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded border border-white/30 bg-[#241236] text-white hover:bg-[#E61C7A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <SidebarNavContent
            groups={navGroups}
            adminProfile={adminProfile}
            role={role}
            onNavigate={() => setDrawerOpen(false)}
            onSignOut={handleSignOut}
            signingOut={signingOut}
          />
        </div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="da-header sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded border-2 border-[var(--da-border)] bg-[#F5E11B] text-[#14091E] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <p className="datara-mono-label da-accent text-[10px] font-bold uppercase tracking-widest">
                DATARA &apos;27 Operations
              </p>
              <h2 className="datara-heading da-text truncate text-lg sm:text-xl font-extrabold">
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="hidden sm:block text-right">
              <p className="da-text text-xs font-bold">
                {adminProfile?.fullName || 'DATARA Admin'}
              </p>
              <p className="da-muted text-[11px]">{adminProfile?.email}</p>
            </div>
            <AdminStatusBadge value={role} />
            <AdminThemeToggle theme={theme} onToggle={toggleTheme} />
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              className="da-btn-secondary hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
