import fs from 'fs';
import path from 'path';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TopoBackground from '../components/motion/TopoBackground';
import DataraHome from '../pages/DataraHome';
import DataraEvents from '../pages/DataraEvents';

function createMockCanvasContext() {
  return {
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
    setTransform: jest.fn(),
  };
}

describe('DATARA Expedition motion & protected route isolation', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancelRaf = window.cancelAnimationFrame;
  const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    window.matchMedia = originalMatchMedia;
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
    Element.prototype.getBoundingClientRect = originalGetBoundingClientRect;
    document.documentElement.classList.remove('datara-fluid-active');
    jest.restoreAllMocks();
  });

  function mockMatchMedia(reduce) {
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: reduce && query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  }

  it('renders TopoBackground safely when 2D canvas context is unavailable', () => {
    HTMLCanvasElement.prototype.getContext = jest.fn(() => null);

    render(<TopoBackground tone="ink" fixedLayer />);
    const container = screen.getByTestId('datara-topo-background');

    expect(container).toHaveAttribute('aria-hidden', 'true');
    expect(container.className).toContain('pointer-events-none');
    expect(container.className).toContain('fixed');
  });

  it('draws contour frames, responds to pointer, and cleans up on unmount', () => {
    const mockCtx = createMockCanvasContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => mockCtx);
    Element.prototype.getBoundingClientRect = jest.fn(() => ({
      width: 900,
      height: 700,
      top: 0,
      left: 0,
      right: 900,
      bottom: 700,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }));
    mockMatchMedia(false);

    const rafSpy = jest.fn(() => 91);
    const cancelSpy = jest.fn();
    window.requestAnimationFrame = rafSpy;
    window.cancelAnimationFrame = cancelSpy;

    const { unmount } = render(
      <section>
        <TopoBackground tone="ink" />
      </section>
    );

    const backdrop = screen.getByTestId('datara-topo-background');
    expect(backdrop).toBeInTheDocument();
    expect(mockCtx.setTransform).toHaveBeenCalled();
    expect(mockCtx.clearRect).toHaveBeenCalled();
    expect(mockCtx.stroke).toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalled();

    fireEvent.pointerMove(backdrop, { clientX: 160, clientY: 90 });
    fireEvent.pointerLeave(backdrop);

    unmount();
    expect(cancelSpy).toHaveBeenCalledWith(91);
  });

  it('respects prefers-reduced-motion by rendering a single static contour frame', () => {
    const mockCtx = createMockCanvasContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => mockCtx);
    Element.prototype.getBoundingClientRect = jest.fn(() => ({
      width: 900,
      height: 700,
      top: 0,
      left: 0,
      right: 900,
      bottom: 700,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }));
    mockMatchMedia(true);

    const rafSpy = jest.fn(() => 99);
    window.requestAnimationFrame = rafSpy;

    render(<TopoBackground tone="paper" />);
    expect(mockCtx.clearRect).toHaveBeenCalled();
    expect(mockCtx.stroke).toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('mounts the Expedition home behind DataraHome with one h1 and the full section set', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/datara']}>
        <DataraHome />
      </MemoryRouter>
    );

    expect(document.documentElement).toHaveClass('datara-fluid-active');
    expect(screen.getByTestId('datara-fluid-page')).toHaveClass('datara-fluid-page--paper');
    expect(screen.getAllByTestId('datara-topo-background').length).toBeGreaterThan(0);

    const h1List = screen.getAllByRole('heading', { level: 1 });
    expect(h1List).toHaveLength(1);
    expect(h1List[0]).toHaveAttribute('id', 'hero-title');
    expect(h1List[0]).toHaveTextContent(/DATARA\s*’27/i);

    expect(screen.getByText(/DELTA PRESENTS/i)).toBeInTheDocument();
    expect(screen.getByText(/DATA SCIENCE DEPARTMENT FEST 2027/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore events/i })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: /Boarding pass/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Festival Roadmap')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /Departures/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: /counting down to main day/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'featured events' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'featured events' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /HACKnSKY/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Notice board/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'about us' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Talk to a human/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /together/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Partner with us/i })).toBeInTheDocument();

    unmount();
    expect(document.documentElement).not.toHaveClass('datara-fluid-active');
  });

  it('keeps protected DataraEvents page completely isolated from the fluid wrapper and contours', () => {
    render(
      <MemoryRouter initialEntries={['/datara/events']}>
        <DataraEvents />
      </MemoryRouter>
    );

    expect(document.documentElement).not.toHaveClass('datara-fluid-active');
    expect(screen.queryByTestId('datara-fluid-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('datara-topo-background')).not.toBeInTheDocument();
  });

  it('scopes dataraFluid.css and dataraHome.css strictly, excludes protected cards, preserves sticky header', () => {
    const cssPath = path.resolve(__dirname, '../styles/dataraFluid.css');
    const cssText = fs.readFileSync(cssPath, 'utf8');
    const homePath = path.resolve(__dirname, '../pages/DataraHome.jsx');
    const homeText = fs.readFileSync(homePath, 'utf8');
    const homeCss = fs.readFileSync(path.resolve(__dirname, '../styles/dataraHome.css'), 'utf8');

    expect(cssText).toMatch(/\.datara-fluid-page\s*\{[\s\S]*?overflow-x:\s*clip;/);
    expect(cssText).not.toMatch(/overflow-x:\s*hidden;/);
    expect(cssText).toContain(':not(.datara-featured-events-grid *)');
    expect(cssText).not.toContain('--card-x');
    expect(cssText).not.toMatch(/\.datara-fluid-band-plum\s*\{[^}]*?radial-gradient/);
    expect(cssText).not.toMatch(/\.datara-fluid-band-deep\s*\{[^}]*?radial-gradient/);

    // Home page markup + styles stay inside the Expedition scope.
    expect(homeText).toContain('datara-home');
    expect(homeText).toContain('Boarding pass');
    expect(homeText).not.toContain('datara-sticker-badge');
    expect(homeText).not.toMatch(/<section[^>]*border-b-\[3px\]/);
    expect(homeCss).toMatch(/\.datara-home \.mega\s*\{/);
    expect(homeCss).not.toMatch(/(^|\n)\s*\.(mega|hero|board|ticket)\s*[,{]/);

    const dataraCss = fs.readFileSync(path.resolve(__dirname, '../styles/datara.css'), 'utf8');
    expect(dataraCss).toMatch(/\.datara-hero-logo-wrap\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*640px;/);
    expect(dataraCss).toMatch(/\.datara-hero-logo-img\s*\{[^}]*width:\s*100%;[^}]*height:\s*auto;/);
  });
});
