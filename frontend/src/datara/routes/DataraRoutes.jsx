import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import DataraHome from '../pages/DataraHome';
import DataraAbout from '../pages/DataraAbout';
import DataraEvents from '../pages/DataraEvents';
import DataraEventDetail from '../pages/DataraEventDetail';
import BuilderCardDetail from '../pages/BuilderCardDetail';
import DepartmentDay from '../pages/DepartmentDay';
import WomenInExcellence from '../pages/WomenInExcellence';
import ProShow from '../pages/ProShow';
import TechnicalPreEvents from '../pages/TechnicalPreEvents';
import TechnicalPreEventDetail from '../pages/TechnicalPreEventDetail';
import DataraSchedule from '../pages/DataraSchedule';
import DataraTeam from '../pages/DataraTeam';
import DataraAnnouncements from '../pages/DataraAnnouncements';
import DataraPartners from '../pages/DataraPartners';
import DataraGallery from '../pages/DataraGallery';
import DataraContact from '../pages/DataraContact';
import DataraNotFound from '../pages/DataraNotFound';

const DataraAdminLogin = lazy(() =>
  import(/* webpackChunkName: "datara-admin-login" */ '../admin/pages/DataraAdminLogin')
);
const DataraAdminWorkspace = lazy(() =>
  import(/* webpackChunkName: "datara-admin-workspace" */ '../admin/DataraAdminWorkspace')
);

function AdminRouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-[#F8EEDA] px-6 py-12 text-center text-[#170C2B]"
    >
      <div
        className="h-9 w-9 animate-spin rounded-full border-4 border-[#E9DAB4] border-t-[#5E1A93]"
        aria-hidden="true"
      />
      <p className="mt-4 text-sm font-semibold text-[#5A4D6B]">
        Loading DATARA Admin...
      </p>
    </div>
  );
}

export default function DataraRoutes() {
  return (
    <Routes>
      <Route index element={<DataraHome />} />
      <Route path="about" element={<DataraAbout />} />
      <Route path="events" element={<DataraEvents />} />
      <Route path="events/department-day" element={<DepartmentDay />} />
      <Route path="events/women-in-excellence" element={<WomenInExcellence />} />
      <Route path="events/proshow" element={<ProShow />} />
      <Route path="events/pre-events" element={<TechnicalPreEvents />} />
      <Route path="events/technical-pre-events/:slug" element={<TechnicalPreEventDetail />} />
      <Route path="events/:eventSlug/:itemSlug" element={<BuilderCardDetail />} />
      <Route path="events/:slug" element={<DataraEventDetail />} />
      <Route path="schedule" element={<DataraSchedule />} />
      <Route path="team" element={<DataraTeam />} />
      <Route path="registration" element={<Navigate to="/datara/events" replace />} />
      <Route path="announcements" element={<DataraAnnouncements />} />
      <Route path="partners" element={<DataraPartners />} />
      <Route path="gallery" element={<DataraGallery />} />
      <Route path="contact" element={<DataraContact />} />
      <Route
        path="admin/login"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <DataraAdminLogin />
          </Suspense>
        }
      />
      <Route
        path="admin/*"
        element={
          <Suspense fallback={<AdminRouteFallback />}>
            <DataraAdminWorkspace />
          </Suspense>
        }
      />
      <Route path="*" element={<DataraNotFound />} />
    </Routes>
  );
}
