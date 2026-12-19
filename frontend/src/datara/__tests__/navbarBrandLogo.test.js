import fs from 'fs';
import path from 'path';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DataraNavbar from '../components/DataraNavbar';
import DataraLayout from '../components/DataraLayout';

describe('DATARA navbar SVG wordmark integration', () => {
  test('renders accessible brand link to /datara with the SVG logo image and without D’27 badge or old lockup text', () => {
    render(
      <MemoryRouter initialEntries={['/datara/events']}>
        <DataraNavbar />
      </MemoryRouter>
    );

    const header = screen.getByRole('banner');
    const brandLink = within(header).getByRole('link', { name: /DATARA '27 home/i });
    expect(brandLink).toHaveAttribute('href', '/datara');

    // Presentational img inside labelled link: use hidden: true so empty-alt img is inspected cleanly
    const logoImg = within(brandLink).getByRole('presentation', { hidden: true });
    expect(logoImg).toHaveAttribute('alt', '');
    expect(logoImg).toHaveAttribute('src', expect.stringMatching(/datara-icon/));
    expect(logoImg).toHaveAttribute('width', '320');
    expect(logoImg).toHaveAttribute('height', '320');
    expect(logoImg).toHaveAttribute('loading', 'eager');
    expect(logoImg).toHaveAttribute('decoding', 'async');

    expect(within(header).queryByText(/D’27|D'27/)).not.toBeInTheDocument();
    expect(within(header).queryByText(/Data Science Fest/i)).not.toBeInTheDocument();
    expect(within(header).queryByText(/DATARA\s*’27/i)).not.toBeInTheDocument();

    const navLinks = within(within(header).getByRole('navigation', { name: 'DATARA navigation' })).getAllByRole('link');
    expect(navLinks.map((a) => a.textContent.trim())).toEqual([
      'Home', 'About', 'Events', 'Schedule', 'Team', 'Contact', 'Partner',
    ]);
  });

  test('mobile menu toggle still works and clicking the brand link closes mobile menu', () => {
    render(
      <MemoryRouter initialEntries={['/datara/about']}>
        <DataraLayout>
          <div>Body</div>
        </DataraLayout>
      </MemoryRouter>
    );

    const toggle = screen.getByRole('button', { name: /Open DATARA menu/i });
    fireEvent.click(toggle);
    expect(screen.getByRole('navigation', { name: 'DATARA mobile navigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /DATARA '27 home/i }));
    expect(screen.queryByRole('navigation', { name: 'DATARA mobile navigation' })).not.toBeInTheDocument();
  });
});

describe('datara-wordmark.svg asset safety', () => {
  test('SVG asset contains no scripts, event handlers, foreignObject, or external HTTP links', () => {
    const svgPath = path.resolve(__dirname, '../assets/datara-wordmark.svg');
    const raw = fs.readFileSync(svgPath, 'utf8');

    expect(raw).not.toMatch(/<script\b/i);
    expect(raw).not.toMatch(/\bon[a-z]+\s*=/i);
    expect(raw).not.toMatch(/<foreignObject\b/i);
    expect(raw).not.toMatch(/<text\b/i);
    expect(raw).not.toMatch(/<image\b/i);
    expect(raw).not.toMatch(/@import/i);

    const externalUrls = [...raw.matchAll(/https?:\/\/[^\s'"<>]+/gi)].map((m) => m[0]);
    expect(externalUrls.every((u) => u === 'http://www.w3.org/2000/svg')).toBe(true);
  });
});
