import { useCallback, useRef, useState } from 'react';

/**
 * State for an image lightbox.
 *   const lb = useLightbox(images)
 *   lb.open(image, index)   remember which element had focus, then open
 *   lb.close()              close and report the element to give focus back to
 *   lb.next() / lb.prev()   wrap around at the ends
 *   lb.index                number when open, otherwise null
 *   lb.image                the current image or null
 *   lb.returnFocusTo        element to focus after closing (may be null)
 *
 * The signature of `open` matches the `onOpen(image, index)` callback that
 * Person 1's GalleryGrid calls.
 */
// One shared empty list, so an invalid `images` value does not create a new
// array on every render and make the callbacks below change each time.
const NO_IMAGES = [];

export function useLightbox(images) {
  const list = Array.isArray(images) ? images : NO_IMAGES;
  const [rawIndex, setRawIndex] = useState(null);
  const returnFocusTo = useRef(null);

  // An index is only valid while an image exists there. If the list shrinks
  // while the lightbox is open, it behaves as closed instead of crashing.
  const index = rawIndex !== null && list[rawIndex] ? rawIndex : null;

  const open = useCallback((image, position) => {
    let at = Number.isInteger(position) ? position : list.indexOf(image);
    if (at < 0) at = 0;
    returnFocusTo.current = typeof document !== 'undefined' ? document.activeElement : null;
    setRawIndex(at);
  }, [list]);

  const close = useCallback(() => setRawIndex(null), []);

  const step = useCallback(
    (delta) => {
      setRawIndex((current) => {
        if (current === null || list.length === 0) return current;
        return (current + delta + list.length) % list.length;
      });
    },
    [list]
  );

  return {
    index,
    image: index === null ? null : list[index],
    count: list.length,
    open,
    close,
    next: useCallback(() => step(1), [step]),
    prev: useCallback(() => step(-1), [step]),
    returnFocusTo,
  };
}
