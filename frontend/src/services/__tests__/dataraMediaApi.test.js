import {
  deleteDataraMedia,
  promoteStagingMedia,
  uploadDataraMedia,
} from '../dataraMediaApi';
import { supabase } from '../../lib/supabaseClient';

jest.mock('../../lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      getUser: jest.fn(),
    },
    functions: {
      invoke: jest.fn(),
    },
  },
}));

const VALID_UUID = '00000000-0000-4027-8000-000000000101';

function createValidFile(name = 'poster.png', type = 'image/png') {
  const file = new Blob(['png-bytes'], { type });
  file.name = name;
  if (typeof file.arrayBuffer !== 'function') {
    file.arrayBuffer = async () => new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer;
  }
  return file;
}

describe('dataraMediaApi shared upload, promotion, deletion, and error reporting', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    supabase.auth.getSession.mockResolvedValue({
      data: { session: { access_token: 'valid-jwt-token' } },
      error: null,
    });
    supabase.auth.getUser.mockResolvedValue({
      data: { user: { id: 'admin-user-id' } },
      error: null,
    });
  });

  test.each([
    ['event', 'poster'],
    ['event', 'landscape_banner'],
    ['event', 'portrait_banner'],
    ['technical_pre_event', 'poster'],
    ['technical_pre_event', 'landscape_banner'],
    ['artist', 'photo'],
    ['artist', 'banner'],
    ['award_category', 'badge'],
    ['awardee', 'photo'],
    ['partner', 'logo'],
    ['announcement', 'media'],
    ['announcement', 'attachment'],
    ['gallery', 'media'],
    ['gallery', 'thumbnail'],
  ])('uploads to staging cleanly for %s / %s', async (entityType, slot) => {
    supabase.functions.invoke.mockResolvedValue({
      data: { ok: true, action: 'upload', bucket: 'datara-private-staging', entityType, slot },
      error: null,
    });

    const result = await uploadDataraMedia({
      file: createValidFile(),
      entityType,
      entityId: VALID_UUID,
      slot,
    });

    expect(result.error).toBeNull();
    expect(result.data).toMatchObject({ ok: true, entityType, slot });
    expect(supabase.functions.invoke).toHaveBeenCalledWith(
      'manage-datara-media',
      expect.objectContaining({
        headers: { Authorization: 'Bearer valid-jwt-token' },
      })
    );
  });

  test('extracts Kong 503 gateway JSON message instead of opaque non-2xx message', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 503,
          clone: () => ({
            text: async () => JSON.stringify({ message: 'name resolution failed' }),
          }),
        },
      },
    });

    const result = await uploadDataraMedia({
      file: createValidFile(),
      entityType: 'event',
      entityId: VALID_UUID,
      slot: 'poster',
    });

    expect(result.data).toBeNull();
    expect(result.error).toMatchObject({
      code: 'EDGE_RUNTIME_UNAVAILABLE',
      status: 503,
    });
    expect(result.error.message).toMatch(/HTTP 503: name resolution failed/i);
    expect(result.error.message).toMatch(/Edge Runtime/i);
  });

  test('extracts Edge Function structured error message and code on 403/409 responses', async () => {
    supabase.functions.invoke.mockResolvedValue({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 409,
          text: async () =>
            JSON.stringify({
              code: 'PUBLISHED_RECORD_CONFLICT',
              error: 'Published records cannot reference private staging media.',
            }),
        },
      },
    });

    const result = await deleteDataraMedia({
      entityType: 'award_category',
      entityId: VALID_UUID,
      slot: 'badge',
    });

    expect(result.error).toMatchObject({
      code: 'PUBLISHED_RECORD_CONFLICT',
      status: 409,
      message: 'Published records cannot reference private staging media.',
    });
  });

  test('blocks unauthenticated requests, SVG MIME types, and client bucket/path injection', async () => {
    supabase.auth.getSession.mockResolvedValue({ data: { session: null }, error: null });

    const unauth = await promoteStagingMedia({
      entityType: 'event',
      entityId: VALID_UUID,
      slot: 'poster',
    });
    expect(unauth.error).toMatchObject({ code: 'AUTH_REQUIRED', status: 401 });
    expect(supabase.functions.invoke).not.toHaveBeenCalled();

    const badMime = await uploadDataraMedia({
      file: createValidFile('icon.svg', 'image/svg+xml'),
      entityType: 'partner',
      entityId: VALID_UUID,
      slot: 'logo',
    });
    expect(badMime.error).toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' });

    const injectedPath = await promoteStagingMedia({
      entityType: 'artist',
      entityId: VALID_UUID,
      slot: 'photo',
      bucket: 'datara-public-media',
    });
    expect(injectedPath.error).toMatchObject({ code: 'INVALID_REQUEST' });
  });

  test.each([
    ['photo'],
    ['banner'],
    ['badge'],
    ['image'],
    ['slide'],
    ['logo'],
  ])('supports upload and promote on builder_custom_media slot "%s"', async (slot) => {
    supabase.functions.invoke.mockResolvedValueOnce({
      data: {
        ok: true,
        action: 'upload',
        entityType: 'builder_custom_media',
        bucket: 'datara-private-staging',
        slot,
      },
      error: null,
    });

    const uploadRes = await uploadDataraMedia({
      file: createValidFile('asset.png', 'image/png'),
      entityType: 'builder_custom_media',
      entityId: VALID_UUID,
      slot,
    });
    expect(uploadRes.error).toBeNull();
    expect(uploadRes.data).toMatchObject({
      ok: true,
      entityType: 'builder_custom_media',
      bucket: 'datara-private-staging',
      slot,
    });

    supabase.functions.invoke.mockResolvedValueOnce({
      data: {
        ok: true,
        action: 'promote',
        entityType: 'builder_custom_media',
        bucket: 'datara-public-media',
        slot,
      },
      error: null,
    });

    const promoteRes = await promoteStagingMedia({
      entityType: 'builder_custom_media',
      entityId: VALID_UUID,
      slot,
    });
    expect(promoteRes.error).toBeNull();
    expect(promoteRes.data).toMatchObject({
      ok: true,
      entityType: 'builder_custom_media',
      bucket: 'datara-public-media',
      slot,
    });
  });

  test('rejects invalid slots on builder_custom_media and propagates SLOT_SECTION_MISMATCH cleanly', async () => {
    const invalidSlot = await uploadDataraMedia({
      file: createValidFile('asset.png', 'image/png'),
      entityType: 'builder_custom_media',
      entityId: VALID_UUID,
      slot: 'poster',
    });
    expect(invalidSlot.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(supabase.functions.invoke).not.toHaveBeenCalled();

    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 400,
          text: async () =>
            JSON.stringify({
              code: 'SLOT_SECTION_MISMATCH',
              error: 'Custom media slot "banner" is not valid for section type "gallery".',
            }),
        },
      },
    });

    const mismatch = await promoteStagingMedia({
      entityType: 'builder_custom_media',
      entityId: VALID_UUID,
      slot: 'banner',
    });
    expect(mismatch.error).toMatchObject({
      code: 'SLOT_SECTION_MISMATCH',
      status: 400,
      message: expect.stringMatching(/not valid for section type "gallery"/i),
    });
  });

  test('handles replacement upload, cleared metadata deletion, and protected/failed error responses', async () => {
    supabase.functions.invoke.mockResolvedValueOnce({
      data: {
        ok: true,
        action: 'upload',
        entityType: 'event',
        entityId: VALID_UUID,
        slot: 'poster',
        bucket: 'datara-private-staging',
        path: `events/${VALID_UUID}/poster/replacement.png`,
      },
      error: null,
    });

    const replaceRes = await uploadDataraMedia({
      file: createValidFile('replacement.png', 'image/png'),
      entityType: 'event',
      entityId: VALID_UUID,
      slot: 'poster',
    });
    expect(replaceRes.error).toBeNull();
    expect(replaceRes.data.bucket).toBe('datara-private-staging');

    supabase.functions.invoke.mockResolvedValueOnce({
      data: {
        ok: true,
        action: 'delete',
        entityType: 'builder_custom_media',
        entityId: VALID_UUID,
        slot: 'logo',
        deletedFromStorage: true,
        record: {
          id: VALID_UUID,
          status: 'draft',
          media_bucket: null,
          media_path: null,
        },
      },
      error: null,
    });

    const deleteRes = await deleteDataraMedia({
      entityType: 'builder_custom_media',
      entityId: VALID_UUID,
      slot: 'logo',
    });
    expect(deleteRes.error).toBeNull();
    expect(deleteRes.data).toMatchObject({
      ok: true,
      action: 'delete',
      deletedFromStorage: true,
      record: { media_bucket: null, media_path: null },
    });

    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 409,
          text: async () =>
            JSON.stringify({
              code: 'PUBLISHED_MEDIA_PROTECTED',
              error: 'Cannot delete media still referenced by published content elsewhere.',
            }),
        },
      },
    });

    const protectedErr = await deleteDataraMedia({
      entityType: 'gallery',
      entityId: VALID_UUID,
      slot: 'media',
    });
    expect(protectedErr.error).toMatchObject({
      code: 'PUBLISHED_MEDIA_PROTECTED',
      status: 409,
    });

    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          status: 500,
          text: async () =>
            JSON.stringify({
              code: 'METADATA_UPDATE_FAILED',
              error: 'Failed to update database metadata; uploaded staging file was rolled back.',
            }),
        },
      },
    });

    const failedUpload = await uploadDataraMedia({
      file: createValidFile('fail.png', 'image/png'),
      entityType: 'event',
      entityId: VALID_UUID,
      slot: 'poster',
    });
    expect(failedUpload.error).toMatchObject({
      code: 'METADATA_UPDATE_FAILED',
      status: 500,
      message: 'Failed to update database metadata; uploaded staging file was rolled back.',
    });
  });
});
