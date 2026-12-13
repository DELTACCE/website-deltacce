import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * Accessible image lightbox.
 *
 * Keyboard: Esc closes, ArrowLeft / ArrowRight move between images, Tab and
 * Shift+Tab stay inside the dialog. Focus moves to the close button on open and
 * returns to the previously focused element on close. The page behind does not
 * scroll while the lightbox is open. Each image uses its real alt text, and the
 * position ("Image 2 of 5") is announced politely to screen readers.
 *
 * Props: lightbox = the object returned by useLightbox(images).
 * Styling is deliberately neutral so Person 1 can restyle without touching logic.
 */
export default function Lightbox({ lightbox }) {
  const { index, image, count, close, next, prev, returnFocusTo } = lightbox;
  const isOpen = index !== null;
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  // Move focus in on open, give it back on close.
  useEffect(() => {
    if (!isOpen) return undefined;
    const target = returnFocusTo.current;
    if (closeRef.current) closeRef.current.focus();
    return () => {
      if (target && typeof target.focus === 'function' && document.contains(target)) {
        target.focus();
      }
    };
  }, [isOpen, returnFocusTo]);

  // Lock page scroll while open.
  useEffect(() => {
    if (!isOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  // Keyboard handling.
  useEffect(() => {
    if (!isOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowRight' && count > 1) {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft' && count > 1) {
        event.preventDefault();
        prev();
      } else if (event.key === 'Tab' && dialogRef.current) {
        const items = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE));
        if (items.length === 0) {
          event.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, count, close, next, prev]);

  if (!isOpen || !image) return null;

  const buttonClass =
    'inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-yellow-300';

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 p-4"
      onMouseDown={(event) => {
        // Only a click on the dark backdrop itself closes, never one inside the dialog.
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Image viewer: ${image.alt}`}
        className="relative flex max-h-full w-full max-w-5xl flex-col items-center gap-3"
      >
        <button ref={closeRef} type="button" onClick={close} aria-label="Close image viewer" className={`${buttonClass} self-end`}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex w-full items-center justify-between gap-3">
          {count > 1 ? (
            <button type="button" onClick={prev} aria-label="Previous image" className={buttonClass}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <span className="h-11 w-11" aria-hidden="true" />
          )}

          <img src={image.url} alt={image.alt} className="max-h-[70vh] min-w-0 flex-1 object-contain" />

          {count > 1 ? (
            <button type="button" onClick={next} aria-label="Next image" className={buttonClass}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <span className="h-11 w-11" aria-hidden="true" />
          )}
        </div>

        {image.title ? <p className="text-center text-sm text-white">{image.title}</p> : null}
        <p role="status" aria-live="polite" className="text-xs text-white/80">
          {`Image ${index + 1} of ${count}`}
        </p>
      </div>
    </div>,
    document.body
  );
}
