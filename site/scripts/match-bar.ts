/// <reference lib="dom" />
/**
 * Compact bar of a match page: it slides out from under the top bar once the two teams of the scoreboard
 * have scrolled away, and goes back when they return. A tap on it goes back to the top of the page.
 */
const bar = document.querySelector<HTMLElement>('.match-bar');
const teams = document.querySelector<HTMLElement>('.scoreboard-main');

if (bar && teams) {
  bar.hidden = false;
  const topbar = document.querySelector<HTMLElement>('.topbar');
  const observer = new IntersectionObserver(
    ([entry]) => {
      const gone = !entry!.isIntersecting && entry!.boundingClientRect.top < (topbar?.offsetHeight ?? 0);
      bar.classList.toggle('is-shown', gone);
    },
    { rootMargin: `-${topbar?.offsetHeight ?? 0}px 0px 0px 0px` },
  );
  observer.observe(teams);
  bar.addEventListener('click', () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  });
}
