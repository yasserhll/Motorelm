import { useEffect, useRef } from 'react';

export function useScrollReveal() {
  const observerRef = useRef<IntersectionObserver | null>(null);

  // Recreating the observer on every render would disconnect it before its
  // async callback fires (e.g. while data is still loading in) — keep one
  // instance alive for the component's lifetime instead.
  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            // Don't unobserve — once visible, stays visible
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
    );

    return () => observerRef.current?.disconnect();
  }, []);

  useEffect(() => {
    const targets = document.querySelectorAll('[data-reveal]:not(.is-visible), [data-stagger]:not(.is-visible)');
    targets.forEach((el) => observerRef.current?.observe(el));
  });
}
