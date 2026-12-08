/// <reference lib="dom" />
/**
 * Map of the clubs page (Leaflet, OpenStreetMap tiles): one pin per club, at its main hall. On a phone, the map
 * or the list (choice kept for the visit), and under the map a row of club cards that follows the selected pin;
 * on a wide screen, the list beside the map. The search and the pool menu (clubs-list.ts) filter both: the map
 * shows the clubs left in the list. Without JavaScript, only the list.
 */
import type { LatLngBounds, Map as LeafletMap, Marker } from 'leaflet';
import type { ClubMapData } from '../lib/map.ts';

const KEY = 'volley37-clubs-view';
const root = document.querySelector<HTMLElement>('[data-club-map]');

if (root) {
  const data = JSON.parse(root.querySelector('script[type="application/json"]')!.textContent!) as ClubMapData;
  const layout = root.closest<HTMLElement>('[data-clubs-layout]')!;
  const list = layout.querySelector<HTMLElement>('[data-club-list]')!;
  const canvas = root.querySelector<HTMLElement>('.club-map-canvas')!;
  const strip = root.querySelector<HTMLElement>('[data-map-cards]')!;
  const cards = new Map([...strip.querySelectorAll<HTMLElement>('[data-map-card]')].map((card) => [card.dataset.mapCard!, card]));
  const switchButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-club-view]')];
  const wide = matchMedia('(min-width: 64rem)');
  const markers = new Map<string, Marker>();
  let map: LeafletMap | undefined;
  let departement: LatLngBounds | undefined;
  let loading: Promise<void> | undefined;
  let selected: string | null = null;
  let shown = new Set(cards.keys());

  const visible = (): boolean => wide.matches || layout.dataset.view === 'map';
  // On a phone the cards cover the bottom of the map: pins are kept above them.
  const padding = (): { paddingTopLeft: [number, number]; paddingBottomRight: [number, number] } => ({
    paddingTopLeft: [24, 24],
    paddingBottomRight: [24, wide.matches ? 24 : strip.offsetHeight + 24],
  });

  // The whole département, or the clubs left by the search and the pool menu.
  const fit = (): void => {
    if (!map) return;
    if (shown.size === cards.size) {
      // The whole département, edge to edge; on a phone its southern tip may go under the cards, its clubs are further north.
      map.fitBounds(departement!, { padding: [0, 0], paddingBottomRight: [0, wide.matches ? 0 : strip.offsetHeight * 0.4] });
      return;
    }
    const points = data.pins.filter((pin) => shown.has(pin.club)).map((pin) => [pin.lat, pin.lon] as [number, number]);
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0]!, 14);
    else map.fitBounds(points, { ...padding(), maxZoom: 14 });
  };

  const setLabels = (): void => {
    canvas.classList.toggle('is-far', map!.getZoom() < 11);
    canvas.classList.toggle('show-labels', map!.getZoom() >= 12.5);
  };

  const select = (club: string | null, from: 'pin' | 'card' | 'filter'): void => {
    if (selected) {
      markers.get(selected)?.getElement()?.classList.remove('is-selected');
      markers.get(selected)?.getTooltip()?.getElement()?.classList.remove('is-on');
      markers.get(selected)?.setZIndexOffset(0);
      cards.get(selected)?.classList.remove('is-selected');
    }
    selected = club;
    if (!club) return;
    const marker = markers.get(club);
    marker?.getElement()?.classList.add('is-selected');
    marker?.getTooltip()?.getElement()?.classList.add('is-on');
    marker?.setZIndexOffset(1000);
    cards.get(club)?.classList.add('is-selected');
    if (from === 'pin') {
      if (wide.matches) {
        const item = list.querySelector<HTMLElement>(`[data-club-group="${club}"]`);
        // Within the list only: the page itself does not move.
        if (item) {
          const [box, row] = [list.getBoundingClientRect(), item.getBoundingClientRect()];
          list.scrollBy({ top: row.top - box.top - (box.height - row.height) / 2, behavior: 'smooth' });
        }
        item?.classList.remove('is-flash');
        void item?.offsetWidth;
        item?.classList.add('is-flash');
      } else {
        const card = cards.get(club)!;
        strip.scrollTo({ left: card.offsetLeft - (strip.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
      }
    }
    if (from === 'card' && map && marker) {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      const size = map.getSize();
      if (point.x < 24 || point.y < 24 || point.x > size.x - 24 || point.y > size.y - strip.offsetHeight - 24) {
        map.panTo(marker.getLatLng());
      }
    }
  };

  const load = (): Promise<void> =>
    (loading ??= (async () => {
      const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
      const bounds = L.latLngBounds(data.outline);
      departement = bounds;
      map = L.map(canvas, {
        maxBounds: bounds.pad(0.25),
        maxBoundsViscosity: 0.8,
        minZoom: 8,
        maxZoom: 16,
        zoomSnap: 0.25,
        zoomControl: wide.matches,
      });
      map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 16,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">les contributeurs d’OpenStreetMap</a>',
      }).addTo(map);
      L.polygon(data.outline, { className: 'map-outline', fill: false, interactive: false }).addTo(map);

      for (const pin of data.pins) {
        const card = cards.get(pin.club);
        if (!card) continue;
        const name = card.querySelector('.map-card-name > span')!.textContent!;
        const icon = document.createElement('span');
        icon.append(card.querySelector('.badge')!.cloneNode(true));
        const marker = L.marker([pin.lat, pin.lon], {
          icon: L.divIcon({ className: 'club-pin', html: icon.innerHTML, iconSize: [30, 30] }),
          title: name,
          alt: name,
          keyboard: true,
          riseOnHover: true,
        });
        marker.bindTooltip(name, { permanent: true, direction: 'right', offset: [14, 0], className: 'map-label' });
        marker.on('click', () => select(pin.club, 'pin'));
        markers.set(pin.club, marker);
      }
      map.on('zoomend', setLabels);
      new ResizeObserver(() => map!.invalidateSize()).observe(canvas);
      update();
      fit();
      setLabels();
    })());

  const update = (): void => {
    const before = shown;
    shown = new Set([...list.querySelectorAll<HTMLElement>('[data-club-group]:not([hidden])')].map((club) => club.dataset.clubGroup!));
    const teams = new Set([...list.querySelectorAll<HTMLElement>('[data-team]:not([hidden])')].map((team) => team.dataset.team!));
    for (const [club, card] of cards) {
      card.hidden = !shown.has(club);
      for (const team of card.querySelectorAll<HTMLElement>('[data-map-team]')) team.hidden = !teams.has(team.dataset.mapTeam!);
    }
    if (map) {
      for (const [club, marker] of markers) {
        if (shown.has(club)) marker.addTo(map);
        else marker.remove();
      }
      if (selected) select(selected, 'filter');
      if (before.size !== shown.size || [...shown].some((club) => !before.has(club))) fit();
    }
    if (selected && !shown.has(selected)) select(null, 'filter');
    if (map && !wide.matches && !selected) {
      strip.scrollTo({ left: 0 });
      select([...cards.values()].find((card) => !card.hidden)?.dataset.mapCard ?? null, 'filter');
    }
  };

  // The map fills the phone screen below the head of the page, whose height depends on the fonts and the width.
  const measure = (): void => {
    if (root.offsetHeight) root.style.setProperty('--map-top', `${root.getBoundingClientRect().top + scrollY}px`);
  };

  const show = (view: 'map' | 'list'): void => {
    layout.dataset.view = view;
    measure();
    for (const button of switchButtons) button.setAttribute('aria-pressed', String(button.dataset.clubView === view));
    try {
      sessionStorage.setItem(KEY, view);
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
    if (visible()) {
      void load().then(() => map!.invalidateSize());
    }
  };

  // The card at the centre of the row is the selected club.
  let settle: number | undefined;
  strip.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = window.setTimeout(() => {
      const middle = strip.scrollLeft + strip.clientWidth / 2;
      const nearest = [...cards.values()]
        .filter((card) => !card.hidden)
        .sort((a, b) => Math.abs(a.offsetLeft + a.offsetWidth / 2 - middle) - Math.abs(b.offsetLeft + b.offsetWidth / 2 - middle))[0];
      if (nearest && nearest.dataset.mapCard !== selected) select(nearest.dataset.mapCard!, 'card');
    }, 120);
  });

  const hover = (club: string, on: boolean): void => {
    const marker = markers.get(club);
    marker?.getElement()?.classList.toggle('is-hover', on);
    marker?.getTooltip()?.getElement()?.classList.toggle('is-on', on || club === selected);
    marker?.setZIndexOffset(on ? 2000 : club === selected ? 1000 : 0);
  };
  for (const item of list.querySelectorAll<HTMLElement>('[data-club-group]')) {
    item.addEventListener('mouseenter', () => hover(item.dataset.clubGroup!, true));
    item.addEventListener('mouseleave', () => hover(item.dataset.clubGroup!, false));
  }

  for (const button of switchButtons) button.addEventListener('click', () => show(button.dataset.clubView === 'list' ? 'list' : 'map'));
  document.addEventListener('volley37:clubs-shown', update);
  wide.addEventListener('change', () => {
    if (visible()) void load().then(() => map!.invalidateSize());
  });
  new ResizeObserver(measure).observe(document.querySelector('.page-head')!);
  show(layout.dataset.view === 'list' ? 'list' : 'map');
  update();
}
