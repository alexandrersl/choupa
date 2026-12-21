import type { ClubsData, PoolData, VenuesData } from '../../core/model.ts';
import { parisDay, type DayKey } from './dates.ts';
import type { GeoData } from './map.ts';
import { anchorDay } from './match-days.ts';
import type { PlacesFile, VenuePlace } from './places.ts';
import { buildSeason, hasResult, NO_ZONES, teamHistories, zonesOf, type SeasonRecord, type SeasonView } from './views.ts';

const poolFiles = import.meta.glob<PoolData>('../../data/*/poule-*.json', { eager: true, import: 'default' });
const clubFiles = import.meta.glob<ClubsData>('../../data/*/clubs.json', { eager: true, import: 'default' });
const venueFiles = import.meta.glob<VenuesData>('../../data/*/venues.json', { eager: true, import: 'default' });
const geoFiles = import.meta.glob<GeoData>('./indre-et-loire.json', { eager: true, import: 'default' });

/** Outline of the département and centre of its communes, for the map of the clubs (`indre-et-loire.json`). */
export const loadGeo = (): GeoData => Object.values(geoFiles)[0]!;

const placeFiles = import.meta.glob<PlacesFile>('./gymnases.json', { eager: true, import: 'default' });
const places = new Map(Object.values(placeFiles)[0]!.places.map((place) => [place.id, place]));

/** Position and address of a hall (`gymnases.json`), `null` for a hall not written there yet. */
export const venuePlace = (venueId: number): VenuePlace | null => places.get(venueId) ?? null;

let seasons: SeasonView[] | undefined;

/**
 * Every season found in data/, most recent first, read once per build. Archived seasons have no
 * clubs or halls file: they use those of the current season (towns, full names, hall towns).
 */
export function loadSeasons(): SeasonView[] {
  if (seasons) return seasons;
  const pools = Object.values(poolFiles);
  const years = [...new Set(pools.map((p) => p.season))].sort((a, b) => b - a);
  const latest = years[0];
  if (latest === undefined) {
    throw new Error('Aucune donnée dans data/ : lancer `npm run scrape`.');
  }
  const clubs = Object.values(clubFiles).find((c) => c.season === latest);
  const venues = Object.values(venueFiles).find((v) => v.season === latest);
  seasons = years.map((year) => buildSeason(pools.filter((p) => p.season === year), clubs, venues));
  return seasons;
}

let histories: Map<string, SeasonRecord[]> | undefined;

/** Place of a team in every season of data/ where its name appears, most recent first. */
export function loadTeamHistory(teamId: string): SeasonRecord[] {
  histories ??= teamHistories(loadSeasons());
  return histories.get(teamId) ?? [];
}

/** The season in progress: the most recent one in data/. */
export function loadCurrentSeason(): SeasonView {
  return loadSeasons()[0]!;
}

export function loadSeason(year: number): SeasonView {
  const season = loadSeasons().find((s) => s.season === year);
  if (!season) throw new Error(`Saison absente de data/ : ${year}`);
  return season;
}

/** Archived seasons, most recent first. */
export const loadArchivedSeasons = (): SeasonView[] => loadSeasons().slice(1);

export const isCurrentSeason = (season: SeasonView): boolean => season.season === loadCurrentSeason().season;

/**
 * Season shown by the page being built: archive routes set `Astro.locals.season`, every other page
 * shows the current season.
 */
export function pageSeason(locals: App.Locals): SeasonView {
  return locals.season ?? loadCurrentSeason();
}

/**
 * Promotion and relegation zones, shown for the current season only, once the pool has a result:
 * before that, ranks only follow team names.
 */
export function seasonZones(season: SeasonView, pool: PoolData): ReturnType<typeof zonesOf> {
  return isCurrentSeason(season) && pool.matches.some(hasResult) ? zonesOf(season, pool) : NO_ZONES;
}

/** Path of a page within a season: the current season at the root, archives under /saisons/<year>/. */
export function seasonPath(season: SeasonView, path: string): string {
  const clean = path.replace(/^\//, '');
  return isCurrentSeason(season) ? clean : `saisons/${season.season}/${clean}`;
}

/** URL of a page of the site, with the deployment base path. */
export function href(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}

/** Absolute address of a page or file of the site, for calendars and subscription links. */
export function absoluteUrl(path: string): string {
  return new URL(href(path), import.meta.env.SITE).toString();
}

/** Address of a match page, relative to the site. */
export const matchPath = (matchId: string): string => `matchs/${matchId}/`;
export const matchImagePath = (matchId: string): string => `apercus/${matchId}.png`;

/** Address of a team's calendar file, relative to the site. */
export const calendarPath = (teamId: string, reminder = false): string =>
  `calendriers/${reminder ? 'rappel/' : ''}${teamId}.ics`;

export const SOURCE_URL = 'https://volley37-ufolep-fsgt.fr/';

/**
 * Day of the build, in Paris. "Today" and "this week" on the pages are frozen at build time,
 * so the site has to be rebuilt every day (roadmap step 4); pages always print the date they mean.
 */
export const BUILD_DAY: DayKey = parisDay(new Date());

/** Day the matches pages of a season are built around: today, or the same moment of an earlier season. */
export const matchesAnchor = (season: SeasonView): DayKey => anchorDay(season, BUILD_DAY, loadCurrentSeason().season);
