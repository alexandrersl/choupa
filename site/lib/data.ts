import type { ClubsData, PoolData, VenuesData } from '../../core/model.ts';
import { parisDay, type DayKey } from './dates.ts';
import { buildSeason, type SeasonView } from './views.ts';

const poolFiles = import.meta.glob<PoolData>('../../data/*/poule-*.json', { eager: true, import: 'default' });
const clubFiles = import.meta.glob<ClubsData>('../../data/*/clubs.json', { eager: true, import: 'default' });
const venueFiles = import.meta.glob<VenuesData>('../../data/*/venues.json', { eager: true, import: 'default' });

let cached: SeasonView | undefined;

/** The most recent season found in data/, read once per build. */
export function loadCurrentSeason(): SeasonView {
  if (cached) return cached;
  const pools = Object.values(poolFiles);
  const latest = Math.max(...pools.map((p) => p.season));
  if (!Number.isFinite(latest)) {
    throw new Error('Aucune donnée dans data/ : lancer `npm run scrape`.');
  }
  const clubs = Object.values(clubFiles).find((c) => c.season === latest);
  const venues = Object.values(venueFiles).find((v) => v.season === latest);
  cached = buildSeason(pools.filter((p) => p.season === latest), clubs, venues);
  return cached;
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

/** Address of a team's calendar file, relative to the site. */
export const calendarPath = (teamId: string): string => `calendriers/${teamId}.ics`;

export const SOURCE_URL = 'https://volley37-ufolep-fsgt.fr/';

/**
 * Day of the build, in Paris. "Today" and "this week" on the pages are frozen at build time,
 * so the site has to be rebuilt every day (roadmap step 4); pages always print the date they mean.
 */
export const BUILD_DAY: DayKey = parisDay(new Date());
