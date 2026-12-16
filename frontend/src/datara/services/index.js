import { supabase } from '../../lib/supabaseClient';
import * as api from './api/apiService';
import * as mock from './mock/mockService';

// The one place that decides where DATARA data comes from.
//
//  - Supabase configured (REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY set):
//    the real backend through ./api/apiService.js.
//  - Not configured, during development or tests: the mock data, so the site and
//    the test suite work with no backend.
//  - Not configured in a PRODUCTION build: still the real service, which fails with
//    a clear error. Mock content must never be shown to visitors as if it were real.
const useRealBackend = Boolean(supabase) || process.env.NODE_ENV === 'production';
const impl = useRealBackend ? api : mock;

export const SERVICE_SOURCE = impl.SERVICE_SOURCE;

export const getEvents = (...args) => impl.getEvents(...args);
export const getSchedules = (...args) => impl.getSchedules(...args);
export const getAnnouncements = (...args) => impl.getAnnouncements(...args);
export const getPartners = (...args) => impl.getPartners(...args);
export const getGallery = (...args) => impl.getGallery(...args);
export const getAwards = (...args) => impl.getAwards(...args);
export const getArtists = (...args) => impl.getArtists(...args);
export const getTechnicalPreEvents = (...args) => impl.getTechnicalPreEvents(...args);
export const submitEnquiry = (...args) => impl.submitEnquiry(...args);
export const getBuilderPageByEventSlug = (...args) => impl.getBuilderPageByEventSlug(...args);
export const getBuilderCardDetail = (...args) => impl.getBuilderCardDetail(...args);
