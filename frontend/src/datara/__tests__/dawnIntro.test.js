import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { DawnWordmark, useDawnIntro } from '../components/motion/DawnIntro';

function Intro() {
  const { playing, replay } = useDawnIntro();
  return (
    <section className="hero">
      <h1><DawnWordmark playing={playing} /></h1>
      {playing && <span>Playing</span>}
      <button onClick={replay}>Replay</button>
    </section>
  );
}

const originalMatchMedia = window.matchMedia;
const originalScrollTo = window.scrollTo;

beforeEach(() => {
  jest.useFakeTimers();
  window.matchMedia = () => ({ matches: false });
  window.scrollTo = jest.fn();
});

afterEach(() => {
  window.matchMedia = originalMatchMedia;
  window.scrollTo = originalScrollTo;
  jest.useRealTimers();
});

test('the hero heading stays mounted through playback and replay', () => {
  const { unmount } = render(<Intro />);
  const heading = screen.getByRole('heading');
  expect(screen.getByText('Playing')).toBeInTheDocument();
  act(() => jest.advanceTimersByTime(4300));
  expect(screen.queryByText('Playing')).toBeNull();
  fireEvent.click(screen.getByText('Replay'));
  act(() => jest.advanceTimersByTime(4300));
  expect(screen.queryByText('Playing')).toBeNull();
  expect(screen.getByRole('heading')).toBe(heading);
  unmount();
  render(<Intro />);
  expect(screen.queryByText('Playing')).toBeNull();
});

test('replay respects reduced motion and can be interrupted by Escape', () => {
  render(<Intro />);
  fireEvent.click(screen.getByText('Replay'));
  expect(screen.getByText('Playing')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByText('Playing')).toBeNull();
  window.matchMedia = () => ({ matches: true });
  fireEvent.click(screen.getByText('Replay'));
  expect(screen.queryByText('Playing')).toBeNull();
});
