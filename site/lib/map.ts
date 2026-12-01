import { slugify } from '../../core/slug.ts';
import type { ClubSummary } from './views.ts';

/** Outline of Indre-et-Loire and centre of each of its communes, longitude and latitude in degrees. */
export interface GeoData {
  outline: [number, number][];
  towns: { name: string; lon: number; lat: number }[];
}

export interface TownMarker {
  town: string;
  /** Id of the town's section in the list of clubs. */
  anchor: string;
  lat: number;
  lon: number;
  clubs: { id: string; name: string }[];
}

/** What the map of the clubs page needs, embedded in the page for its script. */
export interface ClubMapData {
  /** Outline of the département, as [latitude, longitude] pairs. */
  outline: [number, number][];
  markers: TownMarker[];
  /** Address of the clubs pages, ending with a slash: `<clubs>/<club id>/`. */
  clubsUrl: string;
}

/**
 * One marker per town of the clubs, at the centre of the commune: the source site gives no address.
 * Towns that are not communes of Indre-et-Loire are returned apart and left off the map.
 */
export function clubTowns(clubs: ClubSummary[], geo: GeoData): { markers: TownMarker[]; missing: string[] } {
  const centres = new Map(geo.towns.map((t) => [slugify(t.name), t]));
  const byTown = new Map<string, { id: string; name: string }[]>();
  for (const club of clubs) {
    if (club.town !== null) byTown.set(club.town, [...(byTown.get(club.town) ?? []), { id: club.id, name: club.name }]);
  }
  const markers: TownMarker[] = [];
  const missing: string[] = [];
  for (const [town, list] of [...byTown].sort(([a], [b]) => a.localeCompare(b, 'fr'))) {
    const centre = centres.get(slugify(town));
    if (centre) markers.push({ town, anchor: slugify(town), lat: centre.lat, lon: centre.lon, clubs: list });
    else missing.push(town);
  }
  return { markers, missing };
}
