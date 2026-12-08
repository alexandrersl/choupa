import { slugify } from '../../core/slug.ts';
import type { VenuePlace } from './places.ts';
import type { SeasonView } from './views.ts';

/** Outline of Indre-et-Loire and centre of each of its communes, longitude and latitude in degrees. */
export interface GeoData {
  outline: [number, number][];
  towns: { name: string; lon: number; lat: number }[];
}

export interface ClubPin {
  club: string;
  /** Name of the club's main hall, as on the source site. */
  hall: string;
  venueId: number;
  lat: number;
  lon: number;
  /** Precision of the position, from `gymnases.json`. */
  precision: VenuePlace['precision'];
}

/** What the map of the clubs page needs, embedded in the page for its script. */
export interface ClubMapData {
  /** Outline of the département, as [latitude, longitude] pairs. */
  outline: [number, number][];
  pins: ClubPin[];
}

/**
 * One pin per club, at the hall where its teams play most of their home matches. A tie goes to the hall in the
 * club's own town (USEAB plays as much at Beaumont-en-Véron as at Avoine, its town), then to the smaller id.
 * Clubs without a home match in a known hall, or whose hall has no position yet, are returned apart.
 */
export function clubPins(season: SeasonView, placeOf: (venueId: number) => VenuePlace | null): { pins: ClubPin[]; missing: string[] } {
  const counts = new Map<string, Map<number, number>>();
  for (const pool of season.pools) {
    const clubOf = new Map(pool.teams.map((t) => [t.id, slugify(t.club)]));
    for (const match of pool.matches) {
      if (match.venueId === null) continue;
      const club = clubOf.get(match.home)!;
      const halls = counts.get(club) ?? new Map<number, number>();
      halls.set(match.venueId, (halls.get(match.venueId) ?? 0) + 1);
      counts.set(club, halls);
    }
  }
  const pins: ClubPin[] = [];
  const missing: string[] = [];
  for (const club of new Set([...season.teamById.values()].map(({ team }) => slugify(team.club)))) {
    const town = season.clubById.get(club)?.town;
    const inTown = (id: number): number => (town && season.venueById.get(id)?.town === town ? 1 : 0);
    const [main] = [...(counts.get(club) ?? [])].sort(([a, n], [b, m]) => m - n || inTown(b) - inTown(a) || a - b);
    const place = main ? placeOf(main[0]) : null;
    const venue = main ? season.venueById.get(main[0]) : undefined;
    if (!place || !venue) {
      missing.push(club);
      continue;
    }
    pins.push({ club, hall: venue.name, venueId: venue.id, lat: place.lat, lon: place.lon, precision: place.precision });
  }
  return { pins: pins.sort((a, b) => a.club.localeCompare(b.club)), missing };
}
