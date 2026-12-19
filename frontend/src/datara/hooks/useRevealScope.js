import { useEffect } from 'react';

const HAS_INTERSECTION_OBSERVER = typeof IntersectionObserver !== 'undefined';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Expedition scroll reveals for every `[data-reveal]` node inside `ref`.
 *
 * The entrance styles only apply once `.is-anim` is on the scope, so markup
 * stays fully visible when IntersectionObserver or motion is unavailable
 * (jsdom, reduced motion) and tests never see invisible content.
 */
export default function useRevealScope(ref) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;

    const nodes = Array.from(root.querySelectorAll('[data-reveal]'));
    const animate = HAS_INTERSECTION_OBSERVER && !prefersReducedMotion();

    if (!animate) {
      nodes.forEach((node) => node.classList.add('in'));
      return undefined;
    }

    root.classList.add('is-anim');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -5% 0px' }
    );

    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [ref]);
}
