import fs from 'fs';
import path from 'path';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DataFlowBackground from '../components/motion/DataFlowBackground';
import DataraHome from '../pages/DataraHome';
import DataraEvents from '../pages/DataraEvents';

function createMockCanvasContext() {
  return {
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadraticCurveTo: jest.fn(),
    stroke: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
    setTransform: jest.fn(),
    createLinearGradient: jest.fn(() => ({ addColorStop: jest.fn() })),
  };
}

describe('DATARA Living Data Network & Protected Route Isolation', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalMatchMedia = window.matchMedia;
  const originalRaf = window.requestAnimationFrame;
  const originalCancelRaf = window.cancelAnimationFrame;

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    window.matchMedia = originalMatchMedia;
    window.requestAnimationFrame = originalRaf;
    window.cancelAnimationFrame = originalCancelRaf;
    document.documentElement.classList.remove('datara-fluid-active');
    jest.restoreAllMocks();
  });

  it('renders DataFlowBackground safely when 2D canvas context is unavailable', () => {
    HTMLCanvasElement.prototype.getContext = jest.fn(() => null);

    render(<DataFlowBackground variant="ecosystem" fixedLayer />);
    const container = screen.getByTestId('datara-data-flow-ecosystem');

    expect(container).toHaveAttribute('aria-hidden', 'true');
    expect(container.className).toContain('pointer-events-none');
    expect(container.className).toContain('fixed');
  });

  it('animates spline streams & network nodes, responds smoothly to pointer/scroll, and cleans up on unmount', () => {
    const mockCtx = createMockCanvasContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => mockCtx);
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    const rafSpy = jest.fn(() => 91);
    const cancelSpy = jest.fn();
    window.requestAnimationFrame = rafSpy;
    window.cancelAnimationFrame = cancelSpy;

    const { unmount } = render(
      <section>
        <DataFlowBackground variant="ecosystem" />
      </section>
    );

    const backdrop = screen.getByTestId('datara-data-flow-ecosystem');
    expect(backdrop).toBeInTheDocument();
    expect(rafSpy).toHaveBeenCalled();

    fireEvent.pointerMove(backdrop, { clientX: 160, clientY: 90 });
    fireEvent.pointerLeave(backdrop);
    fireEvent.scroll(window);

    unmount();
    expect(cancelSpy).toHaveBeenCalledWith(91);
  });

  it('respects prefers-reduced-motion by rendering a static Living Data Network frame', () => {
    const mockCtx = createMockCanvasContext();
    HTMLCanvasElement.prototype.getContext = jest.fn(() => mockCtx);
    window.matchMedia = jest.fn().mockImplementation((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));

    const rafSpy = jest.fn(() => 99);
    window.requestAnimationFrame = rafSpy;

    render(<DataFlowBackground variant="ecosystem" />);
    expect(mockCtx.clearRect).toHaveBeenCalled();
    expect(mockCtx.quadraticCurveTo).toHaveBeenCalled();
    expect(mockCtx.stroke).toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('mounts one continuous page-spanning Living Data Network behind DataraHome', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/datara']}>
        <DataraHome />
      </MemoryRouter>
    );

    expect(document.documentElement).toHaveClass('datara-fluid-active');
    expect(screen.getAllByTestId('datara-data-flow-ecosystem')).toHaveLength(1);
    const h1List = screen.getAllByRole('heading', { level: 1 });
    expect(h1List).toHaveLength(1);
    const heroLogo = within(h1List[0]).getByRole('img', {
      name: /DATARA '27: Data Science Department Fest 2027/i,
    });
    expect(heroLogo).toHaveAttribute('width', '2000');
    expect(heroLogo).toHaveAttribute('height', '2000');
    expect(heroLogo).toHaveAttribute('loading', 'eager');
    expect(heroLogo).toHaveAttribute('decoding', 'async');
    expect(h1List[0]).not.toHaveTextContent(/Datara\s*’27/i);
    expect(screen.getByText(/DELTA PRESENTS/i)).toBeInTheDocument();
    expect(screen.getByText(/DATA SCIENCE DEPARTMENT FEST 2027/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Flagship Events/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /HACKnSKY/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Featured Events/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /About Us/i })).toBeInTheDocument();

    unmount();
    expect(document.documentElement).not.toHaveClass('datara-fluid-active');
  });

  it('keeps protected DataraEvents page completely isolated from fluid wrapper and Living Data Network', () => {
    render(
      <MemoryRouter initialEntries={['/datara/events']}>
        <DataraEvents />
      </MemoryRouter>
    );

    expect(document.documentElement).not.toHaveClass('datara-fluid-active');
    expect(screen.queryByTestId('datara-fluid-page')).not.toBeInTheDocument();
    expect(screen.queryByTestId('datara-data-flow-ecosystem')).not.toBeInTheDocument();
  });

  it('scopes dataraFluid.css strictly, excludes protected cards, preserves sticky header, and removes harsh borders', () => {
    const cssPath = path.resolve(__dirname, '../styles/dataraFluid.css');
    const cssText = fs.readFileSync(cssPath, 'utf8');
    const homePath = path.resolve(__dirname, '../pages/DataraHome.jsx');
    const homeText = fs.readFileSync(homePath, 'utf8');

    expect(cssText).toMatch(/\.datara-fluid-page\s*\{[\s\S]*?overflow-x:\s*clip;/);
    expect(cssText).not.toMatch(/overflow-x:\s*hidden;/);
    expect(cssText).toContain(':not(.datara-featured-events-grid *)');
    expect(cssText).not.toContain('--card-x');
    expect(homeText).toContain('datara-living-card');
    expect(homeText).not.toContain('datara-sticker-badge');
    expect(homeText).not.toMatch(/<section[^>]*border-b-\[3px\]/);
    // Ensure intermediate section bands fade cleanly to alpha 0 at 0% and 100% without clipped radials
    expect(cssText).not.toMatch(/\.datara-fluid-band-plum\s*\{[^}]*?radial-gradient/);
    expect(cssText).not.toMatch(/\.datara-fluid-band-deep\s*\{[^}]*?radial-gradient/);

    const dataraCss = fs.readFileSync(path.resolve(__dirname, '../styles/datara.css'), 'utf8');
    expect(dataraCss).toMatch(/\.datara-hero-logo-wrap\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*640px;/);
    expect(dataraCss).toMatch(/\.datara-hero-logo-img\s*\{[^}]*width:\s*100%;[^}]*height:\s*auto;/);
  });
});
