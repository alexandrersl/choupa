/// <reference lib="dom" />
/**
 * Display switch for chips and panels ([data-switcher] > a[href="#id"] + [data-panel] id="id").
 * Several switchers may share a page, even nested: each one only drives its own links and panels.
 * Without JavaScript every panel stays visible and the chips are plain anchors.
 * An address pointing inside a panel (a match of a round) opens that panel and scrolls to the element.
 */
for (const root of document.querySelectorAll<HTMLElement>('[data-switcher]')) {
  const own = <T extends Element>(selector: string): T[] =>
    [...root.querySelectorAll<T>(selector)].filter((el) => el.closest('[data-switcher]') === root);
  const links = own<HTMLAnchorElement>('a[data-switch]');
  const panels = own<HTMLElement>('[data-panel]');

  const select = (id: string, updateUrl: boolean): boolean => {
    if (!panels.some((panel) => panel.id === id)) return false;
    for (const panel of panels) panel.hidden = panel.id !== id;
    for (const link of links) {
      if (link.hash === `#${id}`) {
        link.setAttribute('aria-current', 'true');
        const strip = link.closest<HTMLElement>('.chips');
        if (strip) strip.scrollLeft = link.offsetLeft - (strip.clientWidth - link.clientWidth) / 2;
      } else {
        link.removeAttribute('aria-current');
      }
    }
    if (updateUrl && root.dataset.url !== 'off') history.replaceState(null, '', `#${id}`);
    return true;
  };

  root.classList.add('is-enhanced');
  for (const link of links) {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      select(link.hash.slice(1), true);
    });
  }
  const hash = decodeURIComponent(location.hash.slice(1));
  const target = hash ? document.getElementById(hash) : null;
  const holder = target ? panels.find((panel) => panel !== target && panel.contains(target)) : undefined;
  if (holder) {
    select(holder.id, false);
    target!.scrollIntoView({ block: 'center' });
  } else if (!select(hash, false)) {
    select(root.dataset.switcher || panels[0]?.id || '', false);
  }
}
