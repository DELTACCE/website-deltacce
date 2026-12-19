import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as dataraAuth from '../../../services/dataraAuth';
import * as dataraAdminApi from '../../../services/dataraAdminApi';
import * as dataraMediaApi from '../../../services/dataraMediaApi';
import * as eventBuilderApi from '../../../services/eventBuilderApi';
import { supabase } from '../../../lib/supabaseClient';
import DataraRoutes from '../../routes/DataraRoutes';
import DataraNavbar from '../../components/DataraNavbar';


jest.mock('../../../lib/supabaseClient', () => ({
  supabase: {
    storage: {
      from: jest.fn(),
    },
  },
}));

jest.mock('../../../services/dataraAuth', () => {
  const actual = jest.requireActual('../../../services/dataraAuth');
  return {
    ...actual,
    signInDataraAdmin: jest.fn(),
    signOutDataraAdmin: jest.fn(async () => ({ error: null })),
    verifyCurrentDataraAdmin: jest.fn(),
  };
});

jest.mock('../../../services/dataraAdminApi', () => ({
  listAdminEvents: jest.fn(async () => ({ data: [], error: null })),
  createAdminEvent: jest.fn(),
  updateAdminEvent: jest.fn(),
  deleteAdminEvent: jest.fn(),
  listAdminTechnicalPreEvents: jest.fn(async () => ({ data: [], error: null })),
  createAdminTechnicalPreEvent: jest.fn(),
  updateAdminTechnicalPreEvent: jest.fn(),
  deleteAdminTechnicalPreEvent: jest.fn(),
  listAdminSchedules: jest.fn(async () => ({ data: [], error: null })),
  createAdminSchedule: jest.fn(),
  updateAdminSchedule: jest.fn(),
  deleteAdminSchedule: jest.fn(),
  listAdminAnnouncements: jest.fn(async () => ({ data: [], error: null })),
  createAdminAnnouncement: jest.fn(),
  updateAdminAnnouncement: jest.fn(),
  deleteAdminAnnouncement: jest.fn(),
  listAdminPartners: jest.fn(async () => ({ data: [], error: null })),
  createAdminPartner: jest.fn(),
  updateAdminPartner: jest.fn(),
  deleteAdminPartner: jest.fn(),
  listAdminGallery: jest.fn(async () => ({ data: [], error: null })),
  createAdminGalleryItem: jest.fn(),
  updateAdminGalleryItem: jest.fn(),
  deleteAdminGalleryItem: jest.fn(),
  listAdminAwardCategories: jest.fn(async () => ({ data: [], error: null })),
  createAdminAwardCategory: jest.fn(),
  updateAdminAwardCategory: jest.fn(),
  deleteAdminAwardCategory: jest.fn(),
  listAdminAwardees: jest.fn(async () => ({ data: [], error: null })),
  createAdminAwardee: jest.fn(),
  updateAdminAwardee: jest.fn(),
  deleteAdminAwardee: jest.fn(),
  listAdminArtists: jest.fn(async () => ({ data: [], error: null })),
  createAdminArtist: jest.fn(),
  updateAdminArtist: jest.fn(),
  deleteAdminArtist: jest.fn(),
  listAdminSiteSettings: jest.fn(async () => ({ data: [], error: null })),
  createAdminSiteSetting: jest.fn(),
  updateAdminSiteSetting: jest.fn(),
  deleteAdminSiteSetting: jest.fn(),
  listEnquiries: jest.fn(async () => ({ data: [], error: null })),
  getEnquiryById: jest.fn(),
  updateEnquiryStatus: jest.fn(),
  deleteEnquiry: jest.fn(),
  listAuditLogs: jest.fn(async () => ({ data: [], error: null })),
  listDataraAdmins: jest.fn(async () => ({ data: [], error: null })),
  createDataraAdmin: jest.fn(),
  updateDataraAdmin: jest.fn(),
  deleteDataraAdmin: jest.fn(),
}));

jest.mock('../../../services/dataraMediaApi', () => {
  const actual = jest.requireActual('../../../services/dataraMediaApi');
  return {
    ...actual,
    uploadDataraMedia: jest.fn(),
    promoteStagingMedia: jest.fn(),
    deleteDataraMedia: jest.fn(),
  };
});

function renderAtDataraRoute(initialEntry) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/datara/*" element={<DataraRoutes />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('DATARA Admin Dashboard UI', () => {
  // DataraRoutes loads the login page and workspace with React.lazy. In a full
  // run the first dynamic import is transformed by Jest while other suites
  // compete for CPU, which can exceed findBy's default 1s wait. Load both
  // modules once up front so each test resolves them from the module cache.
  beforeAll(async () => {
    await Promise.all([
      import('../pages/DataraAdminLogin'),
      import('../DataraAdminWorkspace'),
    ]);
  }, 60000);

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.removeItem('datara_admin_theme');
    document.documentElement.removeAttribute('data-datara-admin-theme');
    dataraAuth.signOutDataraAdmin.mockResolvedValue({ error: null });
    for (const [key, fn] of Object.entries(dataraAdminApi)) {
      if (typeof fn === 'function' && key.startsWith('list')) {
        fn.mockResolvedValue({ data: [], error: null });
      }
    }
    supabase.storage.from.mockImplementation(() => ({
      createSignedUrl: jest.fn(async () => ({
        data: { signedUrl: 'https://local.test/signed.jpg' },
        error: null,
      })),
      getPublicUrl: jest.fn((path) => ({
        data: { publicUrl: `https://local.test/public/${path}` },
      })),
    }));
  });

  test('public navbar never exposes admin routes', () => {
    render(
      <MemoryRouter initialEntries={['/datara']}>
        <DataraNavbar />
      </MemoryRouter>
    );
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    expect(
      links.some((a) => (a.getAttribute('href') || '').includes('/admin'))
    ).toBe(false);
  });

  test('unauthenticated user visiting /datara/admin is redirected to login', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: { message: 'Authentication session is required.', category: 'auth' },
    });

    renderAtDataraRoute('/datara/admin');

    // Same assertion; the longer wait only absorbs lazy-route load time on a busy machine.
    expect(
      await screen.findByRole('heading', { name: /Administrator Sign In/i }, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  test('login form displays error for non-admin user and succeeds for admin', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValueOnce({
      isAuthorized: false,
      role: null,
      adminProfile: null,
      error: null,
    });
    dataraAuth.signInDataraAdmin.mockResolvedValueOnce({
      user: null,
      session: null,
      role: null,
      adminProfile: null,
      error: { message: 'This account is not authorized as a DATARA administrator.' },
    });

    renderAtDataraRoute('/datara/admin/login');

    const emailInput = await screen.findByLabelText(/Administrator Email/i);
    const passwordInput = screen.getByLabelText(/Password/i);
    fireEvent.change(emailInput, { target: { value: 'student@cce.edu.in' } });
    fireEvent.change(passwordInput, { target: { value: 'Password123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Dashboard/i }));

    expect(
      await screen.findByText(/This account is not authorized as a DATARA administrator/i)
    ).toBeInTheDocument();
  });

  test('editor sees restricted navigation, cannot see delete, and cannot access enquiries', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'editor',
      adminProfile: {
        userId: '11111111-1111-4111-8111-111111111111',
        email: 'editor@datara.test',
        fullName: 'Test Editor',
        role: 'editor',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
          title: 'Draft Workshop',
          slug: 'draft-workshop',
          category: 'pre_event',
          status: 'draft',
        },
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
          title: 'Published Main Day',
          slug: 'published-main-day',
          category: 'main_event',
          status: 'published',
        },
      ],
      error: null,
    });

    renderAtDataraRoute('/datara/admin/content/events');

    await screen.findByText('Draft Workshop');
    expect(screen.getByText('Published Main Day')).toBeInTheDocument();

    // Navigation hides Enquiries, Audit Logs, and Admin Allowlist from Editor
    const nav = screen.getByRole('navigation', { name: /DATARA admin navigation/i });
    expect(within(nav).queryByText('Enquiries')).not.toBeInTheDocument();
    expect(within(nav).queryByText('Audit Logs')).not.toBeInTheDocument();
    expect(within(nav).queryByText('Admin Allowlist')).not.toBeInTheDocument();

    // Editor cannot delete rows, and can only edit draft/unpublished rows
    expect(screen.queryByRole('button', { name: /^Delete$/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Edit$/i })).toHaveLength(1);
  });

  test('admin sees overview stats and enquiry management without hashes', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listEnquiries.mockResolvedValue({
      data: [
        {
          id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
          enquiryType: 'sponsorship',
          name: 'Priya Nair',
          email: 'priya@acme.test',
          organisation: 'Acme Analytics',
          message: 'Interested in Main Day platinum sponsorship.',
          status: 'new',
          createdAt: '2026-12-12T06:00:00.000Z',
        },
      ],
      error: null,
    });
    dataraAdminApi.getEnquiryById.mockResolvedValue({
      data: {
        id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
        enquiryType: 'sponsorship',
        name: 'Priya Nair',
        email: 'priya@acme.test',
        organisation: 'Acme Analytics',
        message: 'Interested in Main Day platinum sponsorship.',
        status: 'new',
        adminNotes: '',
        createdAt: '2026-12-12T06:00:00.000Z',
      },
      error: null,
    });
    dataraAdminApi.updateEnquiryStatus.mockResolvedValue({ data: { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1', status: 'handled' }, error: null });

    renderAtDataraRoute('/datara/admin/enquiries');

    await screen.findByText('Priya Nair');
    expect(screen.getByText('Acme Analytics')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('client_ip_hash');

    fireEvent.click(screen.getByRole('button', { name: /Inspect & Update/i }));
    await screen.findByText(/Interested in Main Day platinum sponsorship/i);

    fireEvent.change(screen.getByLabelText(/Workflow Status/i), { target: { value: 'handled' } });
    fireEvent.change(screen.getByLabelText(/Internal Admin Notes/i), {
      target: { value: 'Spoke with sponsor lead.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Status & Notes/i }));

    await waitFor(() => {
      expect(dataraAdminApi.updateEnquiryStatus).toHaveBeenCalledWith(
        'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1',
        expect.objectContaining({
          status: 'handled',
          adminNotes: 'Spoke with sponsor lead.',
        })
      );
    });
  });

  test('super_admin can access admin allowlist and sees DB last-super-admin protection errors', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'super_admin',
      adminProfile: {
        userId: '33333333-3333-4333-8333-333333333333',
        email: 'super@datara.test',
        fullName: 'Super Admin',
        role: 'super_admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listDataraAdmins.mockResolvedValue({
      data: [
        {
          user_id: '33333333-3333-4333-8333-333333333333',
          email: 'super@datara.test',
          full_name: 'Super Admin',
          role: 'super_admin',
          is_active: true,
          updated_at: '2026-12-12T06:00:00.000Z',
        },
      ],
      error: null,
    });

    dataraAdminApi.deleteDataraAdmin.mockResolvedValue({
      data: null,
      error: { message: 'Cannot delete the last active super_admin.' },
    });

    renderAtDataraRoute('/datara/admin/admins');

    const removeBtn = await screen.findByRole('button', { name: /^Remove$/i });
    fireEvent.click(removeBtn);
    await screen.findByRole('button', { name: /Remove Access/i });
    fireEvent.click(screen.getByRole('button', { name: /Remove Access/i }));

    expect(
      await screen.findByText(/Cannot delete the last active super_admin/i)
    ).toBeInTheDocument();
  });

  test('media manager enforces upload/promote flow cleanly', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
          title: 'Main Day Flagship',
          status: 'draft',
          poster_bucket: 'datara-private-staging',
          poster_path: 'events/main-day/poster.png',
        },
      ],
      error: null,
    });

    dataraMediaApi.promoteStagingMedia.mockResolvedValue({
      data: {
        ok: true,
        bucket: 'datara-public-media',
        path: 'events/main-day/poster.png',
        record: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
          title: 'Main Day Flagship',
          status: 'draft',
          poster_bucket: 'datara-public-media',
          poster_path: 'events/main-day/poster.png',
        },
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/media');

    await screen.findByText('Private Staging');
    fireEvent.click(screen.getByRole('button', { name: /Promote to Public/i }));

    await waitFor(() => {
      expect(dataraMediaApi.promoteStagingMedia).toHaveBeenCalledWith({
        entityType: 'event',
        entityId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
        slot: 'poster',
      });
    });

    expect(await screen.findByText('Public Media')).toBeInTheDocument();
  });

  test('media manager keeps the selected event title and dropdown label after upload returns a partial record', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    const eventId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [{ id: eventId, title: 'Main Day Flagship', status: 'draft' }],
      error: null,
    });

    // The Edge Function returns only id, status and the slot's bucket/path.
    dataraMediaApi.uploadDataraMedia.mockResolvedValue({
      data: {
        ok: true,
        record: {
          id: eventId,
          status: 'draft',
          poster_bucket: 'datara-private-staging',
          poster_path: 'events/main-day/poster.png',
        },
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/media');

    const heading = await screen.findByRole('heading', { level: 4, name: 'Main Day Flagship' });
    expect(heading).toBeInTheDocument();

    const fileInput = screen.getAllByLabelText(/Upload to Staging/i)[0];
    const file = new File(['png'], 'poster.png', { type: 'image/png' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(dataraMediaApi.uploadDataraMedia).toHaveBeenCalledWith(
        expect.objectContaining({ entityId: eventId, slot: 'poster' })
      );
    });

    // Media state updated from the returned record...
    expect(await screen.findByText('Private Staging')).toBeInTheDocument();
    // ...while the existing event details are preserved.
    expect(
      screen.getByRole('heading', { level: 4, name: 'Main Day Flagship' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Main Day Flagship (draft)' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: new RegExp(eventId) })).not.toBeInTheDocument();
  });

  test('content detail dialog keeps existing fields after an upload returns a partial record', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    const eventId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [{ id: eventId, title: 'Main Day Flagship', slug: 'main-day-flagship', status: 'draft' }],
      error: null,
    });
    dataraMediaApi.uploadDataraMedia.mockResolvedValue({
      data: {
        ok: true,
        record: {
          id: eventId,
          status: 'draft',
          poster_bucket: 'datara-private-staging',
          poster_path: 'events/main-day/poster.png',
        },
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/content/events');

    await screen.findByText('Main Day Flagship');
    fireEvent.click(screen.getByRole('button', { name: /^View$/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('main-day-flagship')).toBeInTheDocument();

    const file = new File(['png'], 'poster.png', { type: 'image/png' });
    fireEvent.change(within(dialog).getAllByLabelText(/Upload to Staging/i)[0], {
      target: { files: [file] },
    });

    expect(await within(dialog).findByText('Private Staging')).toBeInTheDocument();
    expect(within(dialog).getByText('Main Day Flagship')).toBeInTheDocument();
    expect(within(dialog).getByText('main-day-flagship')).toBeInTheDocument();
  });

  test('editor receives access restricted notice if visiting /datara/admin/enquiries directly', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'editor',
      adminProfile: {
        userId: '11111111-1111-4111-8111-111111111111',
        email: 'editor@datara.test',
        fullName: 'Test Editor',
        role: 'editor',
        isActive: true,
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/enquiries');
    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
    expect(dataraAdminApi.listEnquiries).not.toHaveBeenCalled();
  });

  test('admin can inspect audit logs and create/delete events with confirmation', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
          title: 'Keynote Session',
          slug: 'keynote-session',
          category: 'main_event',
          status: 'published',
        },
      ],
      error: null,
    });
    dataraAdminApi.deleteAdminEvent.mockResolvedValue({ data: { deleted: true }, error: null });

    renderAtDataraRoute('/datara/admin/content/events');
    const deleteBtn = await screen.findByRole('button', { name: /^Delete$/i });
    fireEvent.click(deleteBtn);
    fireEvent.click(await screen.findByRole('button', { name: /Delete Permanently/i }));

    await waitFor(() => {
      expect(dataraAdminApi.deleteAdminEvent).toHaveBeenCalledWith(
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
      );
    });
  });

  test('defaults to light mode, places theme toggle before Sign Out, persists dark mode in localStorage, and does not affect public routes', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'super_admin',
      adminProfile: {
        userId: '33333333-3333-4333-8333-333333333333',
        email: 'super@datara.test',
        fullName: 'Super Preview Admin',
        role: 'super_admin',
        isActive: true,
      },
      error: null,
    });

    const { unmount: unmountFirst } = renderAtDataraRoute('/datara/admin');
    const toggleBtn = await screen.findByRole('button', { name: /Switch to dark mode/i });
    const shell = screen.getByTestId('datara-admin-shell');
    expect(shell).toHaveAttribute('data-datara-admin-theme', 'light');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    const header = screen.getByRole('banner');
    const signOutBtn = within(header).getByRole('button', { name: /Sign Out/i });
    const roleBadge = within(header).getByText(/super admin/i);
    expect(
      roleBadge.compareDocumentPosition(toggleBtn) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      toggleBtn.compareDocumentPosition(signOutBtn) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    fireEvent.click(toggleBtn);
    expect(shell).toHaveAttribute('data-datara-admin-theme', 'dark');
    expect(window.localStorage.getItem('datara_admin_theme')).toBe('dark');
    expect(
      screen.getByRole('button', { name: /Switch to light mode/i })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.getAttribute('data-datara-admin-theme')).toBeNull();
    unmountFirst();

    // Simulate reload / navigation persistence
    const { unmount: unmountSecond } = renderAtDataraRoute('/datara/admin/content/events');
    const secondToggle = await screen.findByRole('button', { name: /Switch to light mode/i });
    const secondShell = screen.getByTestId('datara-admin-shell');
    expect(secondShell).toHaveAttribute('data-datara-admin-theme', 'dark');
    expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
    unmountSecond();

    // Public navbar stays untouched even while dark mode preference is saved
    render(
      <MemoryRouter initialEntries={['/datara']}>
        <DataraNavbar />
      </MemoryRouter>
    );
    expect(screen.queryByTestId('datara-admin-shell')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Switch to (dark|light) mode/i })
    ).not.toBeInTheDocument();
  });

  test('renders dedicated padded search input without icon interference on Events and Enquiries', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: 'ev-1',
          title: 'Main Day Flagship',
          slug: 'main-day-flagship',
          category: 'main_event',
          status: 'published',
        },
        {
          id: 'ev-2',
          title: 'Workshop Track',
          slug: 'workshop-track',
          category: 'pre_event',
          status: 'draft',
        },
      ],
      error: null,
    });

    const { unmount: unmountEvents } = renderAtDataraRoute('/datara/admin/content/events');
    await screen.findByText('Workshop Track');
    const eventsSearchBox = screen.getByTestId('datara-admin-search-box');
    const eventsSearch = within(eventsSearchBox).getByRole('searchbox');
    const eventsSearchIcon = within(eventsSearchBox).getByTestId('datara-admin-search-icon');
    expect(eventsSearchBox).toHaveClass('datara-admin-search-box');
    expect(eventsSearchIcon).toHaveClass('datara-admin-search-icon');
    expect(eventsSearchIcon).toHaveAttribute('aria-hidden', 'true');
    expect(eventsSearch).toHaveClass('datara-admin-input', 'datara-admin-search-input');

    fireEvent.change(eventsSearch, { target: { value: 'Workshop' } });
    expect(eventsSearch).toHaveValue('Workshop');
    expect(screen.getByText('Workshop Track')).toBeInTheDocument();
    expect(screen.queryByText('Main Day Flagship')).not.toBeInTheDocument();
    unmountEvents();

    dataraAdminApi.listEnquiries.mockResolvedValue({
      data: [
        {
          id: 'enq-1',
          enquiry_type: 'contact',
          status: 'new',
          name: 'Priya Menon',
          email: 'priya@example.edu',
          subject: 'Speaker Schedule',
          message: 'Question about Main Day.',
          created_at: '2026-12-12T10:00:00Z',
        },
        {
          id: 'enq-2',
          enquiry_type: 'sponsorship',
          status: 'in_review',
          name: 'Rahul Nair',
          email: 'rahul@sponsor.test',
          organization_name: 'Delta Partner Corp',
          organisation: 'Delta Partner Corp',
          message: 'Sponsorship tier details.',
          created_at: '2026-12-12T11:00:00Z',
        },
      ],
      error: null,
    });

    renderAtDataraRoute('/datara/admin/enquiries');
    await screen.findByText('Rahul Nair');
    const enquirySearchBox = screen.getByTestId('datara-admin-search-box');
    const enquirySearch = within(enquirySearchBox).getByRole('searchbox');
    const enquirySearchIcon = within(enquirySearchBox).getByTestId('datara-admin-search-icon');
    expect(enquirySearchBox).toHaveClass('datara-admin-search-box');
    expect(enquirySearchIcon).toHaveClass('datara-admin-search-icon');
    expect(enquirySearchIcon).toHaveAttribute('aria-hidden', 'true');
    expect(enquirySearch).toHaveClass('datara-admin-input', 'datara-admin-search-input');

    fireEvent.change(enquirySearch, { target: { value: 'Delta Partner' } });
    expect(enquirySearch).toHaveValue('Delta Partner');
    expect(screen.getByText('Rahul Nair')).toBeInTheDocument();
    expect(screen.queryByText('Priya Menon')).not.toBeInTheDocument();
  });

  test('shared AdminDialog uses single flex-column scroll body and pinned footer across Events, Artists, Technical Pre-Events, and Award Categories', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: '00000000-0000-4027-8000-000000000101',
          title: 'Department Day Flagship',
          slug: 'department-day',
          category: 'main_event',
          status: 'published',
        },
      ],
      error: null,
    });
    dataraAdminApi.listAdminArtists.mockResolvedValue({
      data: [
        {
          id: 'art-1',
          name: 'Rohan Menon',
          stage_name: 'DJ Pulse',
          status: 'draft',
          is_headliner: true,
        },
      ],
      error: null,
    });
    dataraAdminApi.listAdminTechnicalPreEvents.mockResolvedValue({
      data: [
        {
          id: 'tpe-1',
          parent_event_id: '00000000-0000-4027-8000-000000000104',
          title: 'CodeSprint',
          slug: 'codesprint',
          status: 'draft',
        },
      ],
      error: null,
    });
    dataraAdminApi.listAdminAwardCategories.mockResolvedValue({
      data: [
        {
          id: 'cat-1',
          name: 'Community Leadership',
          slug: 'community-leadership',
          status: 'draft',
        },
      ],
      error: null,
    });

    const cases = [
      {
        route: '/datara/admin/content/events',
        rowText: 'Department Day Flagship',
        dialogName: /Edit Event/i,
        mediaSlotLabels: [/Event Poster media manager/i, /Landscape Banner \(16:9\) media manager/i, /Portrait Banner \(9:16\) media manager/i],
      },
      {
        route: '/datara/admin/content/artists',
        rowText: 'DJ Pulse',
        dialogName: /Edit Artist/i,
        mediaSlotLabels: [/Artist Photo media manager/i, /Stage Banner media manager/i],
      },
      {
        route: '/datara/admin/content/technical-pre-events',
        rowText: 'CodeSprint',
        dialogName: /Edit Competition/i,
        mediaSlotLabels: [/Competition Poster/i, /Landscape Banner/i, /Portrait Banner/i],
      },
      {
        route: '/datara/admin/content/award-categories',
        rowText: 'Community Leadership',
        dialogName: /Edit Award Category/i,
        mediaSlotLabels: [/Category Badge media manager/i],
      },
    ];

    for (const item of cases) {
      const { unmount } = renderAtDataraRoute(item.route);
      await screen.findByText(item.rowText);

      fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));
      const dialog = await screen.findByRole('dialog', { name: item.dialogName });
      expect(dialog).toHaveClass('datara-admin-dialog');

      const bodies = within(dialog).getAllByTestId('datara-admin-dialog-body');
      expect(bodies).toHaveLength(1);
      expect(bodies[0]).toHaveClass('datara-admin-dialog-body');

      const footer = within(dialog).getByTestId('datara-admin-dialog-footer');
      expect(footer).toHaveClass('datara-admin-dialog-footer', 'shrink-0');
      expect(within(footer).getByRole('button', { name: /Save Changes/i })).toBeInTheDocument();
      expect(within(footer).getByRole('button', { name: /Cancel/i })).toBeInTheDocument();

      for (const slotPattern of item.mediaSlotLabels) {
        expect(within(bodies[0]).getByRole('region', { name: slotPattern })).toBeInTheDocument();
      }

      fireEvent.click(within(footer).getByRole('button', { name: /Cancel/i }));
      unmount();
    }
  });

  test('Build Page link in Events table navigates through DataraRoutes into AdminEventBuilderPage instead of Overview', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: 'admin-1',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });
    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [
        {
          id: '00000000-0000-4027-8000-000000000101',
          title: 'Department Day',
          slug: 'department-day',
          category: 'main_event',
          status: 'published',
        },
      ],
      error: null,
    });

    const builderSpy = jest
      .spyOn(eventBuilderApi, 'getAdminEventBuilderWorkspace')
      .mockResolvedValue({
        data: {
          event: {
            id: '00000000-0000-4027-8000-000000000101',
            title: 'Department Day',
            slug: 'department-day',
            status: 'published',
          },
          page: null,
          sections: [],
          items: [],
          detailSections: [],
          revisions: [],
        },
        error: null,
      });

    renderAtDataraRoute('/datara/admin/content/events');
    await screen.findByText('Department Day');

    const buildLink = screen.getByRole('link', { name: /Build Page/i });
    expect(buildLink).toHaveAttribute(
      'href',
      '/datara/admin/events/00000000-0000-4027-8000-000000000101/builder'
    );

    fireEvent.click(buildLink);

    expect(
      await screen.findByRole('heading', { level: 3, name: /Event Builder: Department Day/i })
    ).toBeInTheDocument();
    expect(builderSpy).toHaveBeenCalledWith('00000000-0000-4027-8000-000000000101');
    expect(screen.queryByText(/Total Events/i)).not.toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /DATARA admin navigation/i });
    const eventsNavLink = within(nav).getByRole('link', { name: /^Events$/i });
    expect(eventsNavLink.className).toContain('bg-[#FFE02E]');
    builderSpy.mockRestore();
  });

  test('direct visit or refresh to /datara/admin/events/:eventId/builder/ preserves Event Builder route without redirecting to Overview', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: 'admin-1',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });
    const builderSpy = jest
      .spyOn(eventBuilderApi, 'getAdminEventBuilderWorkspace')
      .mockResolvedValue({
        data: {
          event: {
            id: '00000000-0000-4027-8000-000000000102',
            title: "DISHA '27",
            slug: 'women-in-excellence',
            status: 'published',
          },
          page: null,
          sections: [],
          items: [],
          detailSections: [],
          revisions: [],
        },
        error: null,
      });

    renderAtDataraRoute('/datara/admin/events/00000000-0000-4027-8000-000000000102/builder/');

    expect(
      await screen.findByRole('heading', { level: 3, name: /Event Builder: DISHA '27/i })
    ).toBeInTheDocument();
    expect(builderSpy).toHaveBeenCalledWith('00000000-0000-4027-8000-000000000102');
    expect(screen.queryByText(/Total Events/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /Back to Events/i }));
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Events' })
    ).toBeInTheDocument();
    builderSpy.mockRestore();
  });

  test('Edit Event modal preserves sibling media slots and unsaved text fields after delete and upload return partial rows', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    const eventId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9';
    const fullEventRow = {
      id: eventId,
      title: 'DATARA Showcase Draft',
      slug: 'datara-showcase-draft',
      category: 'general',
      status: 'draft',
      poster_bucket: 'datara-public-media',
      poster_path: 'events/showcase/poster.png',
      landscape_banner_bucket: 'datara-public-media',
      landscape_banner_path: 'events/showcase/landscape.png',
      portrait_banner_bucket: 'datara-public-media',
      portrait_banner_path: 'events/showcase/portrait.png',
    };

    dataraAdminApi.listAdminEvents.mockResolvedValue({
      data: [fullEventRow],
      error: null,
    });
    supabase.storage.from.mockReturnValue({
      createSignedUrl: jest.fn(async (p) => ({
        data: { signedUrl: `https://signed.example.local/${p}` },
        error: null,
      })),
      getPublicUrl: jest.fn((p) => ({
        data: { publicUrl: `https://public.example.local/${p}` },
      })),
    });
    dataraMediaApi.deleteDataraMedia.mockResolvedValue({
      data: {
        ok: true,
        action: 'delete',
        record: {
          id: eventId,
          status: 'draft',
          poster_bucket: null,
          poster_path: null,
        },
      },
      error: null,
    });
    dataraMediaApi.uploadDataraMedia.mockResolvedValue({
      data: {
        ok: true,
        action: 'upload',
        bucket: 'datara-private-staging',
        path: 'events/showcase/landscape-next.png',
        record: {
          id: eventId,
          status: 'draft',
          landscape_banner_bucket: 'datara-private-staging',
          landscape_banner_path: 'events/showcase/landscape-next.png',
        },
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/content/events');
    await screen.findByText('DATARA Showcase Draft');
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

    const titleInput = await screen.findByLabelText(/^Title/i);
    fireEvent.change(titleInput, { target: { value: 'Unsaved Edited Event Title' } });

    const posterRegion = screen.getByRole('region', { name: 'Event Poster media manager' });
    const landscapeRegion = screen.getByRole('region', {
      name: 'Landscape Banner (16:9) media manager',
    });
    const portraitRegion = screen.getByRole('region', {
      name: 'Portrait Banner (9:16) media manager',
    });

    expect(within(posterRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(landscapeRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(portraitRegion).getByText('Public Media')).toBeInTheDocument();

    // 1. Delete poster -> poster clears, sibling banners and unsaved title stay intact
    fireEvent.click(within(posterRegion).getByRole('button', { name: /Delete Media/i }));
    const confirmDialog = within(posterRegion).getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Delete Media/i }));

    expect(
      await within(posterRegion).findByText('Managed media cleared from this slot.')
    ).toBeInTheDocument();
    expect(within(posterRegion).getByText('No Asset')).toBeInTheDocument();
    expect(within(landscapeRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(landscapeRegion).getByText('events/showcase/landscape.png')).toBeInTheDocument();
    expect(within(landscapeRegion).getByRole('img')).toHaveAttribute(
      'src',
      'https://public.example.local/events/showcase/landscape.png'
    );
    expect(within(portraitRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(portraitRegion).getByText('events/showcase/portrait.png')).toBeInTheDocument();
    expect(within(portraitRegion).getByRole('img')).toHaveAttribute(
      'src',
      'https://public.example.local/events/showcase/portrait.png'
    );
    expect(screen.getByLabelText(/^Title/i)).toHaveValue('Unsaved Edited Event Title');

    // 2. Replace Landscape Banner -> updates only landscape_banner, portrait stays Public Media and poster stays No Asset
    const replacementFile = new File(['png'], 'landscape-next.png', { type: 'image/png' });
    fireEvent.change(within(landscapeRegion).getByLabelText(/Replace via Staging/i), {
      target: { files: [replacementFile] },
    });

    expect(
      await within(landscapeRegion).findByText(
        'Uploaded to private staging. Review preview before promoting to public.'
      )
    ).toBeInTheDocument();
    expect(within(landscapeRegion).getByText('Private Staging')).toBeInTheDocument();
    expect(
      within(landscapeRegion).getByText('events/showcase/landscape-next.png')
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(within(landscapeRegion).getByRole('img')).toHaveAttribute(
        'src',
        'https://signed.example.local/events/showcase/landscape-next.png'
      );
    });
    expect(within(portraitRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(portraitRegion).getByText('events/showcase/portrait.png')).toBeInTheDocument();
    expect(within(posterRegion).getByText('No Asset')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Title/i)).toHaveValue('Unsaved Edited Event Title');
  });

  test('Edit Artist modal preserves sibling stage banner and unsaved fields after deleting artist photo', async () => {
    dataraAuth.verifyCurrentDataraAdmin.mockResolvedValue({
      isAuthorized: true,
      role: 'admin',
      adminProfile: {
        userId: '22222222-2222-4222-8222-222222222222',
        email: 'admin@datara.test',
        fullName: 'Test Admin',
        role: 'admin',
        isActive: true,
      },
      error: null,
    });

    const artistId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
    dataraAdminApi.listAdminArtists.mockResolvedValue({
      data: [
        {
          id: artistId,
          name: 'Aria Nova',
          stage_name: 'Aria Live',
          status: 'draft',
          photo_bucket: 'datara-public-media',
          photo_path: 'artists/aria/photo.png',
          banner_bucket: 'datara-public-media',
          banner_path: 'artists/aria/banner.png',
        },
      ],
      error: null,
    });
    dataraMediaApi.deleteDataraMedia.mockResolvedValue({
      data: {
        ok: true,
        action: 'delete',
        record: {
          id: artistId,
          status: 'draft',
          photo_bucket: null,
          photo_path: null,
        },
      },
      error: null,
    });

    renderAtDataraRoute('/datara/admin/content/artists');
    await screen.findByText('Aria Nova');
    fireEvent.click(screen.getByRole('button', { name: /^Edit$/i }));

    const artistNameInput = await screen.findByLabelText(/Artist Name/i);
    fireEvent.change(artistNameInput, { target: { value: 'Aria Nova Unsaved' } });

    const photoRegion = screen.getByRole('region', { name: 'Artist Photo media manager' });
    const bannerRegion = screen.getByRole('region', { name: 'Stage Banner media manager' });

    expect(within(photoRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(bannerRegion).getByText('Public Media')).toBeInTheDocument();

    fireEvent.click(within(photoRegion).getByRole('button', { name: /Delete Media/i }));
    const confirmDialog = within(photoRegion).getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /Delete Media/i }));

    expect(
      await within(photoRegion).findByText('Managed media cleared from this slot.')
    ).toBeInTheDocument();
    expect(within(photoRegion).getByText('No Asset')).toBeInTheDocument();
    expect(within(bannerRegion).getByText('Public Media')).toBeInTheDocument();
    expect(within(bannerRegion).getByText('artists/aria/banner.png')).toBeInTheDocument();
    expect(screen.getByLabelText(/Artist Name/i)).toHaveValue('Aria Nova Unsaved');
  });
});
