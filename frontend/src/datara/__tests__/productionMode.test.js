// Production build with NO Supabase configuration.
//
// The Supabase client is null when REACT_APP_SUPABASE_URL / REACT_APP_SUPABASE_ANON_KEY are
// missing. In production the service layer must then use the REAL service, which fails with a
// clear error, and must never fall back to the mock data.

jest.mock('../../lib/supabaseClient', () => ({ supabase: null }));

describe('production build without Supabase configuration', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  test('uses the real service, not the mock', () => {
    process.env.NODE_ENV = 'production';
    jest.isolateModules(() => {
      const services = require('../services');
      expect(services.SERVICE_SOURCE).toBe('supabase');
    });
  });

  test.each(['getEvents', 'getSchedules', 'getAnnouncements', 'getPartners', 'getGallery', 'getAwards'])(
    '%s fails with a "not configured" error and returns no mock rows',
    async (name) => {
      process.env.NODE_ENV = 'production';
      let services;
      jest.isolateModules(() => {
        services = require('../services');
      });
      await expect(services[name]()).rejects.toThrow(/not configured/i);
    }
  );

  test('a form submit reports "not configured" so the form says the backend is pending', async () => {
    process.env.NODE_ENV = 'production';
    let services;
    jest.isolateModules(() => {
      services = require('../services');
    });
    const result = await services.submitEnquiry('contact', {
      name: 'Test User', email: 'test@example.com', subject: 'Hello there', message: 'A long enough message.',
    });
    expect(result).toEqual({ ok: false, reason: 'not_configured' });
  });

  test('in development with no configuration it still uses the mock, so local work is unaffected', () => {
    process.env.NODE_ENV = 'development';
    jest.isolateModules(() => {
      const services = require('../services');
      expect(services.SERVICE_SOURCE).toBe('mock');
    });
  });
});
