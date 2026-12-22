import { useEffect } from 'react';

/**
 * Updates --cursor-x, --cursor-y, and --glow-opacity on all .border-glow-card
 * elements near the pointer for crisp radial border lighting.
 */
export function useCursorGlow() {
  useEffect(() => {
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || prefersReduced) return;

    let rafId = 0;
    let lastEvent: PointerEvent | null = null;

    const update = () => {
      rafId = 0;
      if (!lastEvent) return;
      const { clientX, clientY } = lastEvent;
      const cards = document.querySelectorAll<HTMLElement>('.border-glow-card');

      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        const pad = 42;
        const inside =
          clientX >= rect.left - pad &&
          clientX <= rect.right + pad &&
          clientY >= rect.top - pad &&
          clientY <= rect.bottom + pad;

        if (!inside) {
          card.style.setProperty('--glow-opacity', '0');
          return;
        }

        const x = clientX - rect.left;
        const y = clientY - rect.top;
        card.style.setProperty('--cursor-x', `${x.toFixed(1)}px`);
        card.style.setProperty('--cursor-y', `${y.toFixed(1)}px`);
        card.style.setProperty('--glow-opacity', '1');
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      lastEvent = e;
      if (!rafId) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    const onPointerLeave = () => {
      document.querySelectorAll<HTMLElement>('.border-glow-card').forEach((card) => {
        card.style.setProperty('--glow-opacity', '0');
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
}
