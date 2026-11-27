/// <reference lib="dom" />
/**
 * Display switch for chips and panels ([data-switcher] > a[href="#id"] + [data-panel] id="id").
 * Without JavaScript every panel stays visible and the chips are plain anchors.
 */
for (const root of document.querySelectorAll<HTMLElement>('[data-switcher]')) {
  const links = [...root.querySelectorAll<HTMLAnchorElement>('a[data-switch]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')];

  const select = (id: string): boolean => {
    if (!panels.some((panel) => panel.id === id)) return false;
    for (const panel of panels) panel.hidden = panel.id !== id;
    for (const link of links) {
      const selected = link.hash === `#${id}`;
      if (selected) {
        link.setAttribute('aria-current', 'true');
        const strip = link.closest<HTMLElement>('.chips');
        if (strip) strip.scrollLeft = link.offsetLeft - (strip.clientWidth - link.clientWidth) / 2;
      } else {
        link.removeAttribute('aria-current');
      }
    }
    return true;
  };

  root.classList.add('is-enhanced');
  for (const link of links) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      if (select(link.hash.slice(1))) history.replaceState(null, '', link.hash);
    });
  }
  if (!select(location.hash.slice(1))) select(root.dataset.switcher || panels[0]?.id || '');
}
