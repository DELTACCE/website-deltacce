import { act, render, screen } from '@testing-library/react';
import App from './App';

// Smoke tests for the whole app: the real router, real pages and real components.
// Only browser features that jsdom does not implement are stubbed: scrolling,
// media queries, canvas (the decorative background) and IntersectionObserver
// (the scroll animations).

beforeAll(() => {
  window.scrollTo = jest.fn();
  window.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  };
  // Plain functions, not jest.fn(): Create React App resets jest.fn() behaviour
  // before every test, which would make these return undefined.
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
  HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => ({}) });
});

async function open(path) {
  window.history.pushState({}, '', path);
  const view = render(<App />);
  for (let i = 0; i < 10; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => { await Promise.resolve(); });
  }
  return view;
}

describe('existing DELTA pages still render', () => {
  test.each([
    ['/', /Data Oriented Thinkers/i],
    ['/about', /DELTA/],
    ['/events', /Featured Events/],
    ['/contact', /DELTA/],
    ['/admin/login', /./],
  ])('%s', async (path, expected) => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = await open(path);
    expect(screen.getAllByText(expected).length).toBeGreaterThan(0);
    expect(errorSpy).not.toHaveBeenCalled();
    unmount();
    errorSpy.mockRestore();
  });

  test('the DELTA navbar links to the DATARA section', async () => {
    const { unmount } = await open('/');
    expect(screen.getAllByRole('link', { name: /DATARA/ }).length).toBeGreaterThan(0);
    unmount();
  });
});

describe('tab icon follows the site', () => {
  function seedHead() {
    const icon = document.createElement('link');
    icon.setAttribute('rel', 'icon');
    icon.setAttribute('href', '/assets/delta.png');
    const touch = document.createElement('link');
    touch.setAttribute('rel', 'apple-touch-icon');
    touch.setAttribute('href', '/assets/delta.png');
    const theme = document.createElement('meta');
    theme.setAttribute('name', 'theme-color');
    theme.setAttribute('content', '#000000');
    document.head.append(icon, touch, theme);
    return () => {
      icon.remove();
      touch.remove();
      theme.remove();
    };
  }

  test('/datara swaps the favicon, touch icon and theme colour to DATARA', async () => {
    const cleanup = seedHead();
    const { unmount } = await open('/datara');
    expect(document.querySelector('link[rel="icon"]')).toHaveAttribute('href', '/assets/datara-icon.png');
    expect(document.querySelector('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/assets/datara-icon-180.png');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#170C2B');
    unmount();
    cleanup();
  });

  test('the main DELTA site keeps its own favicon', async () => {
    const cleanup = seedHead();
    const { unmount } = await open('/');
    expect(document.querySelector('link[rel="icon"]')).toHaveAttribute('href', '/assets/delta.png');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute('content', '#000000');
    unmount();
    cleanup();
  });
});

describe('the DATARA section is mounted inside the app', () => {
  test('/datara shows the DATARA home page with a countdown', async () => {
    const { unmount } = await open('/datara');
    expect(screen.getByText('Counting Down to Main Day')).toBeInTheDocument();
    unmount();
  });

  test('/datara/schedule shows the schedule', async () => {
    const { unmount } = await open('/datara/schedule');
    expect(screen.getByText('Event Schedule')).toBeInTheDocument();
    unmount();
  });

  test('an unknown /datara path shows the DATARA not-found page', async () => {
    const { unmount } = await open('/datara/nope');
    expect(screen.getByText('DATARA Page Not Found')).toBeInTheDocument();
    unmount();
  });
});
