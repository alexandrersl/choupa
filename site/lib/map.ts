import { slugify } from '../../core/slug.ts';
import type { ClubSummary } from './views.ts';

/** Outline of Indre-et-Loire and centre of each of its communes, longitude and latitude in degrees. */
export interface GeoData {
  outline: [number, number][];
  towns: { name: string; lon: number; lat: number }[];
}

export interface Bounds {
  west: number;
  east: number;
  south: number;
  north: number;
}

/** Tours and the communes around it, too close together to be told apart on the map of the whole département. */
export const TOURS_AREA: Bounds = { west: 0.5, east: 0.88, south: 47.26, north: 47.48 };

const WIDTH = 360;
const FONT_SIZE = 11;

/**
 * Plane projection of a small area: longitudes are shrunk by the cosine of the mean latitude,
 * which keeps distances right within a département.
 */
export function projection(bounds: Bounds, width = WIDTH): { width: number; height: number; project: (lon: number, lat: number) => [number, number] } {
  const shrink = Math.cos((((bounds.north + bounds.south) / 2) * Math.PI) / 180);
  const scale = width / ((bounds.east - bounds.west) * shrink);
  return {
    width,
    height: Math.round((bounds.north - bounds.south) * scale),
    project: (lon, lat) => [(lon - bounds.west) * shrink * scale, (bounds.north - lat) * scale],
  };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TownMarker {
  town: string;
  /** Id of the town's section in the list of clubs. */
  anchor: string;
  clubs: string[];
  x: number;
  y: number;
  /** Text position, or null when there is no room for it: the marker then only has its accessible name. */
  label: { x: number; y: number; anchor: 'start' | 'end' | 'middle' } | null;
}

export interface MapView {
  width: number;
  height: number;
  /** SVG path of the outline of the département. */
  outline: string;
  markers: TownMarker[];
  /** Markers drawn as plain dots, without label or link: those of the zoomed area on the overview. */
  dots: { x: number; y: number }[];
  /** Frame of the zoomed area, on the overview only. */
  frame: Box | null;
}

export interface ClubMaps {
  overview: MapView;
  zoom: MapView;
  /** Towns of the clubs that are not communes of Indre-et-Loire: not on the maps. */
  missing: string[];
}

const inside = (b: Bounds, lon: number, lat: number): boolean => lon >= b.west && lon <= b.east && lat >= b.south && lat <= b.north;

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Places the labels one by one, to the right, left, above or below their marker, keeping the first
 * position that stays within the map and touches no marker, obstacle nor label already placed.
 */
export function placeLabels(
  points: { name: string; x: number; y: number }[],
  size: { width: number; height: number },
  radius: number,
  obstacles: Box[] = [],
): TownMarker['label'][] {
  const markerBoxes = points.map((p) => ({ x: p.x - radius, y: p.y - radius, width: 2 * radius, height: 2 * radius }));
  const placed: Box[] = [];
  return points.map((p, index) => {
    const width = p.name.length * FONT_SIZE * 0.56;
    const height = FONT_SIZE;
    const gap = radius + 3;
    const candidates = [
      { box: { x: p.x + gap, y: p.y - height / 2, width, height }, label: { x: p.x + gap, y: p.y + height * 0.35, anchor: 'start' as const } },
      { box: { x: p.x - gap - width, y: p.y - height / 2, width, height }, label: { x: p.x - gap, y: p.y + height * 0.35, anchor: 'end' as const } },
      { box: { x: p.x - width / 2, y: p.y - gap - height, width, height }, label: { x: p.x, y: p.y - gap - 1, anchor: 'middle' as const } },
      { box: { x: p.x - width / 2, y: p.y + gap, width, height }, label: { x: p.x, y: p.y + gap + height - 1, anchor: 'middle' as const } },
    ];
    const fit = candidates.find(
      ({ box }) =>
        box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= size.width &&
        box.y + box.height <= size.height &&
        !markerBoxes.some((m, i) => i !== index && overlaps(box, m)) &&
        !obstacles.some((o) => overlaps(box, o)) &&
        !placed.some((other) => overlaps(box, other)),
    );
    if (!fit) return null;
    placed.push(fit.box);
    return fit.label;
  });
}

function outlinePath(geo: GeoData, project: (lon: number, lat: number) => [number, number]): string {
  return `${geo.outline.map(([lon, lat], i) => `${i === 0 ? 'M' : 'L'}${project(lon, lat).map((n) => n.toFixed(1)).join(' ')}`).join('')}Z`;
}

/**
 * Clubs of the season on two maps: the whole département, and the area around Tours. A club is
 * placed at the centre of its commune: the source site gives no address.
 */
export function clubMaps(clubs: ClubSummary[], geo: GeoData): ClubMaps {
  const centres = new Map(geo.towns.map((t) => [slugify(t.name), t]));
  const byTown = new Map<string, string[]>();
  for (const club of clubs) {
    if (club.town !== null) byTown.set(club.town, [...(byTown.get(club.town) ?? []), club.name]);
  }
  const towns = [...byTown]
    .map(([town, names]) => ({ town, clubs: names, centre: centres.get(slugify(town)) }))
    .sort((a, b) => b.clubs.length - a.clubs.length || a.town.localeCompare(b.town, 'fr'));
  const located = towns.filter((t) => t.centre !== undefined).map((t) => ({ ...t, centre: t.centre! }));

  const lons = geo.outline.map(([lon]) => lon);
  const lats = geo.outline.map(([, lat]) => lat);
  const margin = 0.02;
  const whole = { west: Math.min(...lons) - margin, east: Math.max(...lons) + margin, south: Math.min(...lats) - margin, north: Math.max(...lats) + margin };

  const view = (bounds: Bounds, shown: typeof located, radius: number, obstacles: Box[] = []): Omit<MapView, 'dots' | 'frame'> => {
    const { width, height, project } = projection(bounds);
    const points = shown.map((t) => {
      const [x, y] = project(t.centre.lon, t.centre.lat);
      return { name: t.town, x, y };
    });
    const labels = placeLabels(points, { width, height }, radius, obstacles);
    return {
      width,
      height,
      outline: outlinePath(geo, project),
      markers: shown.map((t, i) => ({ town: t.town, anchor: slugify(t.town), clubs: t.clubs, x: points[i]!.x, y: points[i]!.y, label: labels[i] ?? null })),
    };
  };

  const isNear = (t: (typeof located)[number]): boolean => inside(TOURS_AREA, t.centre.lon, t.centre.lat);
  const { project } = projection(whole);
  const [x0, y0] = project(TOURS_AREA.west, TOURS_AREA.north);
  const [x1, y1] = project(TOURS_AREA.east, TOURS_AREA.south);
  const frame = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  const overview = view(whole, located.filter((t) => !isNear(t)), 5, [frame]);
  return {
    overview: {
      ...overview,
      dots: located.filter(isNear).map((t) => {
        const [x, y] = project(t.centre.lon, t.centre.lat);
        return { x, y };
      }),
      frame,
    },
    zoom: { ...view(TOURS_AREA, located.filter(isNear), 6), dots: [], frame: null },
    missing: towns.filter((t) => t.centre === undefined).map((t) => t.town),
  };
}
