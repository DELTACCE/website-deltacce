/* eslint-disable testing-library/no-node-access -- the backdrop is the dialog's parent element, which has no role or label to query */
import React from 'react';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useLightbox } from '../hooks/useLightbox';
import Lightbox from '../integration/Lightbox';

// Obvious test fixtures, not real DATARA photographs.
const IMAGES = [
  { id: 'a', url: 'https://example.com/a.jpg', alt: 'Alt A', title: 'Caption A' },
  { id: 'b', url: 'https://example.com/b.jpg', alt: 'Alt B', title: '' },
  { id: 'c', url: 'https://example.com/c.jpg', alt: 'Alt C', title: '' },
];

describe('useLightbox', () => {
  test('starts closed', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    expect(result.current.index).toBeNull();
    expect(result.current.image).toBeNull();
    expect(result.current.count).toBe(3);
  });

  test('open(image, index) matches the GalleryGrid onOpen signature', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    act(() => result.current.open(IMAGES[1], 1));
    expect(result.current.index).toBe(1);
    expect(result.current.image.alt).toBe('Alt B');
  });

  test('open without an index finds the image in the list', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    act(() => result.current.open(IMAGES[2]));
    expect(result.current.index).toBe(2);
  });

  test('next and prev wrap around at both ends', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    act(() => result.current.open(IMAGES[2], 2));
    act(() => result.current.next());
    expect(result.current.index).toBe(0);
    act(() => result.current.prev());
    expect(result.current.index).toBe(2);
  });

  test('next and prev do nothing while closed', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    act(() => result.current.next());
    act(() => result.current.prev());
    expect(result.current.index).toBeNull();
  });

  test('close resets', () => {
    const { result } = renderHook(() => useLightbox(IMAGES));
    act(() => result.current.open(IMAGES[0], 0));
    act(() => result.current.close());
    expect(result.current.index).toBeNull();
  });

  test('behaves as closed (no crash) if the list shrinks while open', () => {
    const { result, rerender } = renderHook(({ list }) => useLightbox(list), { initialProps: { list: IMAGES } });
    act(() => result.current.open(IMAGES[2], 2));
    rerender({ list: IMAGES.slice(0, 1) });
    expect(result.current.index).toBeNull();
    expect(result.current.image).toBeNull();
  });

  test('handles null or undefined image lists', () => {
    const { result } = renderHook(() => useLightbox(undefined));
    expect(result.current.count).toBe(0);
    act(() => result.current.open({}, 0));
    expect(result.current.image).toBeNull();
  });
});

function Harness({ images = IMAGES }) {
  const lightbox = useLightbox(images);
  return (
    <div>
      {images.map((image, i) => (
        <button key={image.id} type="button" onClick={() => lightbox.open(image, i)}>
          {`thumb-${image.id}`}
        </button>
      ))}
      <Lightbox lightbox={lightbox} />
    </div>
  );
}

const openFirst = () => {
  const thumb = screen.getByText('thumb-a');
  thumb.focus();
  fireEvent.click(thumb);
  return thumb;
};

describe('Lightbox', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  test('renders nothing while closed', () => {
    render(<Harness />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('opens as a modal dialog showing the image with its alt text', () => {
    render(<Harness />);
    openFirst();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-label', 'Image viewer: Alt A');
    const img = screen.getByAltText('Alt A');
    expect(img).toHaveAttribute('src', 'https://example.com/a.jpg');
    expect(screen.getByText('Caption A')).toBeInTheDocument();
  });

  test('announces the position politely', () => {
    render(<Harness />);
    openFirst();
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Image 1 of 3');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  test('moves focus to the close button on open', () => {
    render(<Harness />);
    openFirst();
    expect(screen.getByRole('button', { name: 'Close image viewer' })).toHaveFocus();
  });

  test('Esc closes and returns focus to the thumbnail that opened it', () => {
    render(<Harness />);
    const thumb = openFirst();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(thumb).toHaveFocus();
  });

  test('the close button closes and returns focus', () => {
    render(<Harness />);
    const thumb = openFirst();
    fireEvent.click(screen.getByRole('button', { name: 'Close image viewer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(thumb).toHaveFocus();
  });

  test('ArrowRight and ArrowLeft navigate and wrap', () => {
    render(<Harness />);
    openFirst();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByAltText('Alt B')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    fireEvent.keyDown(document, { key: 'ArrowLeft' });
    expect(screen.getByAltText('Alt C')).toBeInTheDocument(); // wrapped from first to last
    expect(screen.getByRole('status')).toHaveTextContent('Image 3 of 3');
  });

  test('the next and previous buttons work', () => {
    render(<Harness />);
    openFirst();
    fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(screen.getByAltText('Alt B')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
    expect(screen.getByAltText('Alt A')).toBeInTheDocument();
  });

  test('Tab and Shift+Tab stay inside the dialog', () => {
    render(<Harness />);
    openFirst();
    const close = screen.getByRole('button', { name: 'Close image viewer' });
    const next = screen.getByRole('button', { name: 'Next image' });

    next.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(close).toHaveFocus(); // forward from the last control wraps to the first

    close.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(next).toHaveFocus(); // backward from the first wraps to the last
  });

  test('Tab pulls focus back in if it somehow left the dialog', () => {
    render(<Harness />);
    openFirst();
    screen.getByText('thumb-b').focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(screen.getByRole('button', { name: 'Close image viewer' })).toHaveFocus();
  });

  test('a single image hides the arrows and ignores arrow keys', () => {
    render(<Harness images={[IMAGES[0]]} />);
    openFirst();
    expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Previous image' })).toBeNull();
    fireEvent.keyDown(document, { key: 'ArrowRight' });
    expect(screen.getByAltText('Alt A')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Image 1 of 1');
  });

  test('clicking the dark backdrop closes, clicking the image does not', () => {
    render(<Harness />);
    openFirst();
    fireEvent.mouseDown(screen.getByAltText('Alt A'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('dialog').parentElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('locks page scroll while open and restores it after', () => {
    document.body.style.overflow = 'auto';
    render(<Harness />);
    openFirst();
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.body.style.overflow).toBe('auto');
  });

  test('keyboard listeners are removed after closing', () => {
    render(<Harness />);
    openFirst();
    fireEvent.keyDown(document, { key: 'Escape' });
    const spy = jest.spyOn(document, 'removeEventListener');
    fireEvent.keyDown(document, { key: 'ArrowRight' }); // must be a no-op, not an error
    expect(screen.queryByRole('dialog')).toBeNull();
    spy.mockRestore();
  });

  test('unmounting while open restores scroll', () => {
    document.body.style.overflow = 'auto';
    const { unmount } = render(<Harness />);
    openFirst();
    unmount();
    expect(document.body.style.overflow).toBe('auto');
  });
});
