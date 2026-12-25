// Scrolls one part of a page into view and rings it for a moment.
export function bring(view, at) {
  const el = (at && view?.querySelector(at)) || view?.querySelector('.screen > section'); if (!el) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  view.scrollTo({ top: view.scrollTop + el.getBoundingClientRect().top - view.getBoundingClientRect().top - 12, behavior: calm ? 'auto' : 'smooth' });
  el.classList.add('ringed'); setTimeout(() => el.classList.remove('ringed'), 2600); view.focus({ preventScroll: true });
}
