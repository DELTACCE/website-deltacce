/* eslint-disable no-script-url -- javascript: URLs are used on purpose to prove they are rejected */
import { selectGallery } from '../selectors/gallery';
import { getGallery } from '../services';
import { MOCK_GALLERY } from '../services/mock/mockData';

// All values are obvious test fixtures, not real DATARA photographs.
const img = (over) => ({
  id: 'g',
  image_url: 'https://example.com/a.jpg',
  alt_text: 'Test alt',
  caption: 'Test caption',
  status: 'published',
  display_order: 1,
  ...over,
});

describe('selectGallery', () => {
  test('published only', () => {
    const r = selectGallery([
      img({ id: 'a' }),
      img({ id: 'b', status: 'draft' }),
      img({ id: 'c', status: 'archived' }),
      img({ id: 'd', status: 'scheduled' }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['a']);
  });

  test('orders by display_order, nulls last, ties keep input order', () => {
    const r = selectGallery([
      img({ id: 'n1', display_order: null }),
      img({ id: 'two', display_order: 2 }),
      img({ id: 'one', display_order: 1 }),
      img({ id: 'n2', display_order: null }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['one', 'two', 'n1', 'n2']);
  });

  test('matches the GalleryGrid props contract', () => {
    const [r] = selectGallery([img()]);
    expect(r).toMatchObject({ id: 'g', url: 'https://example.com/a.jpg', alt: 'Test alt', title: 'Test caption' });
  });

  test('alt text is never empty: alt_text, then caption, then a generic label', () => {
    const r = selectGallery([
      img({ id: '1', alt_text: 'Own alt', caption: 'Cap' }),
      img({ id: '2', alt_text: '   ', caption: 'Cap only' }),
      img({ id: '3', alt_text: null, caption: null }),
      img({ id: '4', alt_text: undefined, caption: undefined }),
    ]);
    expect(r.map((x) => x.alt)).toEqual(['Own alt', 'Cap only', 'DATARA \u201927 photo 3', 'DATARA \u201927 photo 4']);
    r.forEach((x) => expect(x.alt.trim()).not.toBe(''));
  });

  test('drops rows with a missing or unsafe image URL', () => {
    const r = selectGallery([
      img({ id: 'ok' }),
      img({ id: 'js', image_url: 'javascript:alert(1)' }),
      img({ id: 'data', image_url: 'data:image/svg+xml,<svg onload=alert(1)>' }),
      img({ id: 'none', image_url: null }),
      img({ id: 'rel', image_url: '/local.jpg' }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['ok']);
  });

  test('tolerates bad input and does not mutate it', () => {
    expect(selectGallery(null)).toEqual([]);
    expect(selectGallery(undefined)).toEqual([]);
    const input = [img({ id: 'b', display_order: 2 }), img({ id: 'a', display_order: 1 })];
    const copy = JSON.parse(JSON.stringify(input));
    selectGallery(input);
    expect(input).toEqual(copy);
  });
});

describe('gallery mock', () => {
  test('is empty: no approved photographs exist, so none are invented', async () => {
    expect(MOCK_GALLERY).toEqual([]);
    expect(await getGallery()).toEqual([]);
  });
});
