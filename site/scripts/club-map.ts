/// <reference lib="dom" />
/**
 * Map of the clubs page (Leaflet, OpenStreetMap tiles). Shown only with JavaScript; Leaflet and the
 * tiles are loaded when the visitor opens the map, not with the page.
 */
import type { Map as LeafletMap } from 'leaflet';
import type { ClubMapData } from '../lib/map.ts';

const root = document.querySelector<HTMLDetailsElement>('details[data-club-map]');

if (root) {
  root.hidden = false;
  const data = JSON.parse(root.querySelector('script[type="application/json"]')!.textContent!) as ClubMapData;
  const canvas = root.querySelector<HTMLElement>('.club-map-canvas')!;
  let map: LeafletMap | undefined;
  let loading = false;

  const open = async (): Promise<void> => {
    if (map) {
      map.invalidateSize();
      return;
    }
    if (loading) return;
    loading = true;
    const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
    const bounds = L.latLngBounds(data.outline);
    map = L.map(canvas, {
      maxBounds: bounds.pad(0.25),
      maxBoundsViscosity: 0.8,
      minZoom: 8,
      // Town level at most: markers stand at the centre of the commune, not at the hall.
      maxZoom: 13,
      zoomSnap: 0.5,
      scrollWheelZoom: false,
    });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    map.fitBounds(bounds, { padding: [8, 8] });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 13,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">les contributeurs d’OpenStreetMap</a>',
    }).addTo(map);
    L.polygon(data.outline, { className: 'map-outline', fill: false, interactive: false }).addTo(map);

    for (const town of data.markers) {
      const label = town.clubs.length === 1 ? town.clubs[0]!.name : `${town.clubs.length} clubs`;
      const marker = L.marker([town.lat, town.lon], {
        icon: L.divIcon({
          className: 'map-pin',
          html: town.clubs.length > 1 ? String(town.clubs.length) : '',
          iconSize: town.clubs.length > 1 ? [22, 22] : [16, 16],
        }),
        title: `${town.town} : ${label}`,
        keyboard: true,
      }).addTo(map);
      marker.getElement()?.setAttribute('role', 'button');
      marker.getElement()?.setAttribute('aria-label', `${town.town} : ${town.clubs.map((c) => c.name).join(', ')}`);

      // Club names come from the source site: the popup is built with text nodes, never as HTML.
      const popup = document.createElement('div');
      const name = document.createElement('p');
      name.className = 'map-popup-town';
      name.textContent = town.town;
      const list = document.createElement('ul');
      for (const club of town.clubs) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `${data.clubsUrl}${club.id}/`;
        link.textContent = club.name;
        item.append(link);
        list.append(item);
      }
      popup.append(name, list);
      marker.bindPopup(popup, { closeButton: false });
      marker.bindTooltip(town.town, { permanent: true, direction: 'right', offset: [10, 0], className: 'map-label' });
    }

    const showLabels = (): void => {
      canvas.classList.toggle('show-labels', map!.getZoom() >= 10.5);
    };
    map.on('zoomend', showLabels);
    showLabels();
    // Wheel zoom only once the visitor has chosen the map, so that scrolling the page goes past it.
    map.once('click focus', () => map!.scrollWheelZoom.enable());
  };

  root.addEventListener('toggle', () => {
    if (root.open) void open();
  });
  if (root.open) void open();
}
