/// <reference lib="dom" />
/**
 * Map of the hall on a match page (Leaflet, OpenStreetMap tiles). Shown only with JavaScript; Leaflet and the
 * tiles are loaded when the map comes into view, not with the page.
 */
import type { PlacePrecision } from '../lib/places.ts';

const root = document.querySelector<HTMLElement>('[data-venue-map]');

if (root) {
  root.hidden = false;
  const data = JSON.parse(root.dataset.venueMap!) as { lat: number; lon: number; precision: PlacePrecision; name: string };
  const canvas = root.querySelector<HTMLElement>('.venue-map-canvas')!;

  const load = async (): Promise<void> => {
    const [{ default: L }] = await Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]);
    const centre = L.latLng(data.lat, data.lon);
    const town = data.precision === 'town';
    // One finger scrolls the page past the map until the visitor taps it.
    const map = L.map(canvas, { center: centre, zoom: town ? 13 : 16, minZoom: 9, maxZoom: 18, dragging: false, scrollWheelZoom: false });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    if (town) {
      L.circle(centre, { radius: 900, className: 'venue-area', interactive: false }).addTo(map);
    } else {
      L.marker(centre, {
        icon: L.divIcon({
          className: 'venue-pin',
          html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7.5 7.5 0 0 0-7.5 7.5c0 5.3 6.4 11.8 6.9 12.3a.85.85 0 0 0 1.2 0c.5-.5 6.9-7 6.9-12.3A7.5 7.5 0 0 0 12 2Z"/><circle cx="12" cy="9.5" r="2.75"/></svg>',
          iconSize: [36, 36],
          iconAnchor: [18, 34],
        }),
        title: data.name,
        keyboard: false,
      }).addTo(map);
    }
    map.once('click focus', () => {
      map.dragging.enable();
      map.scrollWheelZoom.enable();
    });
  };

  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    void load();
  });
  observer.observe(root);
}
