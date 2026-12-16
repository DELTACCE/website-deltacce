import fs from 'fs';
import path from 'path';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DataraLayout from '../components/DataraLayout';
import DataraAdminLayout from '../admin/components/DataraAdminLayout';

describe('DATARA Native Scrolling Consistency & Isolation', () => {
  const originalRaf = window.requestAnimationFrame;

  afterEach(() => {
    window.requestAnimationFrame = originalRaf;
    document.documentElement.classList.remove('datara-html');
    jest.restoreAllMocks();
  });

  it('does not intercept wheel events or start rAF scroll loops on DataraLayout', () => {
    const rafSpy = jest.fn();
    window.requestAnimationFrame = rafSpy;

    render(
      <MemoryRouter initialEntries={['/datara']}>
        <DataraLayout>
          <div>Public DATARA Content</div>
        </DataraLayout>
      </MemoryRouter>
    );

    expect(screen.getByText('Public DATARA Content')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('datara-html');

    const wheelEvent = new WheelEvent('wheel', {
      deltaY: 180,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(wheelEvent);

    expect(wheelEvent.defaultPrevented).toBe(false);
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('does not intercept wheel events on DataraAdminLayout', () => {
    const rafSpy = jest.fn();
    window.requestAnimationFrame = rafSpy;

    render(
      <MemoryRouter initialEntries={['/datara/admin']}>
        <DataraAdminLayout
          adminSession={{ email: 'admin@example.com', role: 'admin', displayName: 'Admin' }}
          onSignOut={jest.fn()}
        >
          <div>Admin Content</div>
        </DataraAdminLayout>
      </MemoryRouter>
    );

    expect(screen.getByText('Admin Content')).toBeInTheDocument();

    const wheelEvent = new WheelEvent('wheel', {
      deltaY: 180,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(wheelEvent);

    expect(wheelEvent.defaultPrevented).toBe(false);
    expect(rafSpy).not.toHaveBeenCalled();
  });

  it('confirms no custom JS smooth-scroll controller exists and reduced-motion CSS is intact', () => {
    const smoothScrollPath = path.resolve(
      __dirname,
      '../components/motion/DataraSmoothScroll.jsx'
    );
    expect(fs.existsSync(smoothScrollPath)).toBe(false);

    const dataraCss = fs.readFileSync(
      path.resolve(__dirname, '../styles/datara.css'),
      'utf8'
    );
    expect(dataraCss).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*scroll-behavior:\s*auto\s*!important/);

    const builderPrimitives = fs.readFileSync(
      path.resolve(__dirname, '../builder/renderer/BuilderSectionPrimitives.jsx'),
      'utf8'
    );
    expect(builderPrimitives).toContain("scrollIntoView({ behavior: 'smooth', block: 'start' })");
  });
});
