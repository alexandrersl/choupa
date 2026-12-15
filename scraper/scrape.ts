import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ClubsData, PoolData, VenuesData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { compareWithSite } from './compare.ts';
import { buildClubs, buildVenues, parseClubsPage, parsePlansPage, parseVenues } from './parse-clubs.ts';
import { parsePoolPage } from './parse-pool.ts';

export const SOURCE_URL = 'https://volley37-ufolep-fsgt.fr/';
export const USER_AGENT = 'volley37-refonte/0.1 (+https://github.com/alexandrersl/choupa)';

/** Pool pages of the current season, checked against the site menu on 26/11/2026. */
export const CURRENT_POOLS = [
  { pool: 'A', url: `${SOURCE_URL}?page_id=19` },
  { pool: 'B', url: `${SOURCE_URL}?page_id=21` },
  { pool: 'C', url: `${SOURCE_URL}?page_id=23` },
  { pool: 'D', url: `${SOURCE_URL}?page_id=25` },
  { pool: 'E', url: `${SOURCE_URL}?page_id=27` },
  { pool: 'F', url: `${SOURCE_URL}?page_id=29` },
] as const;

export const CLUBS_URL = `${SOURCE_URL}?page_id=72`;
export const PLANS_URL = `${SOURCE_URL}?page_id=75`;

export type FetchPage = (url: string) => Promise<string>;

export class ScrapeError extends Error {
  override name = 'ScrapeError';
}

export interface Season {
  pools: PoolData[];
  clubs: ClubsData;
  venues: VenuesData;
  /** Problems that do not block the collection, e.g. a club whose town is unknown. */
  warnings: string[];
}

/**
 * Fetches and reads every pool of the current season, then the clubs and plans pages to place
 * each club in its town. Fails, with every problem listed, if a page cannot be read or if a
 * recomputed standings table differs from the site's.
 */
export async function scrapeCurrentSeason(fetchPage: FetchPage, fetchedAt: string): Promise<Season> {
  const pools: PoolData[] = [];
  const problems: string[] = [];
  const warnings: string[] = [];
  const failure = (where: string, error: unknown): string =>
    `${where} : ${error instanceof Error ? error.message : String(error)}`;

  for (const { pool, url } of CURRENT_POOLS) {
    try {
      const { data, siteStandings, warnings: pageWarnings } = parsePoolPage(await fetchPage(url), fetchedAt);
      if (data.pool !== pool) {
        problems.push(`${url} : la page affiche la poule ${data.pool}, poule ${pool} attendue`);
        continue;
      }
      const comparison = compareWithSite(computeStandings(data), siteStandings);
      problems.push(...comparison.differences.map((d) => `Poule ${pool}, classement différent du site : ${d}`));
      warnings.push(...[...pageWarnings, ...comparison.warnings].map((w) => `Poule ${pool}, ${w}`));
      pools.push(data);
    } catch (error) {
      problems.push(failure(`Poule ${pool} (${url})`, error));
    }
  }
  const seasons = new Set(pools.map((p) => p.season));
  if (seasons.size > 1) {
    problems.push(`Les poules n'ont pas toutes la même saison : ${[...seasons].join(', ')}`);
  }

  let clubs: { data: ClubsData; warnings: string[] } | null = null;
  let venues: { data: VenuesData; warnings: string[] } | null = null;
  try {
    const townClubs = parseClubsPage(await fetchPage(CLUBS_URL));
    const plans = await fetchPage(PLANS_URL);
    const teamTowns = parsePlansPage(plans);
    const halls = parseVenues(plans);
    if (problems.length === 0) {
      clubs = buildClubs(pools, townClubs, teamTowns, fetchedAt);
      venues = buildVenues(pools, halls, fetchedAt);
    }
  } catch (error) {
    problems.push(failure(`Clubs et gymnases (${CLUBS_URL}, ${PLANS_URL})`, error));
  }

  if (problems.length > 0 || !clubs || !venues) {
    throw new ScrapeError(`Collecte interrompue, aucun fichier écrit :\n- ${problems.join('\n- ')}`);
  }
  return {
    pools,
    clubs: clubs.data,
    venues: venues.data,
    warnings: [...warnings, ...clubs.warnings, ...venues.warnings],
  };
}

export function poolFilePath(dataDir: string, data: Pick<PoolData, 'season' | 'pool'>): string {
  return join(dataDir, String(data.season), `poule-${data.pool.toLowerCase()}.json`);
}

export function clubsFilePath(dataDir: string, data: Pick<ClubsData, 'season'>): string {
  return join(dataDir, String(data.season), 'clubs.json');
}

export function venuesFilePath(dataDir: string, data: Pick<VenuesData, 'season'>): string {
  return join(dataDir, String(data.season), 'venues.json');
}

/** JSON with each set kept on one line, e.g. [25, 20]. */
export function formatDataFile(data: object): string {
  return `${JSON.stringify(data, null, 2).replace(/\[\s+(-?\d+),\s+(-?\d+)\s+\]/g, '[$1, $2]')}\n`;
}

const withoutFetchedAt = (text: string): string => {
  const { fetchedAt: _, ...rest } = JSON.parse(text) as { fetchedAt?: string };
  return JSON.stringify(rest);
};

/**
 * Keeps the date a postponed match was planned on once the source site shows its new date instead:
 * from the previous file of the pool, either the date it had before being moved or the original date
 * already kept there.
 */
export function keepOriginalDates(previous: PoolData | null, current: PoolData): PoolData {
  const before = new Map((previous?.matches ?? []).map((match) => [match.id, match]));
  return {
    ...current,
    matches: current.matches.map((match) => {
      const old = before.get(match.id);
      if (!match.postponed || !old) return match;
      const originalDate =
        old.postponed?.originalDate ?? (match.postponed.rescheduled && !old.postponed?.rescheduled && old.date !== match.date ? old.date : undefined);
      return originalDate ? { ...match, postponed: { ...match.postponed, originalDate } } : match;
    }),
  };
}

/** Start of the warning of `vanishedMatches`, looked for by the collection workflow to open an issue. */
export const VANISHED_MATCHES = 'Identifiants de matchs changés';

/**
 * Matches of the previous file of a pool missing from the new one, as a warning. Match ids come from
 * team names: a team renamed on the source site changes the ids of all its matches, so subscribed
 * calendars see them deleted and created again, shared links break and the original dates of their
 * postponements are lost (they remain in the git history of data/). Only reported: matching the old
 * ids with the new ones would be a guess.
 */
export function vanishedMatches(previous: PoolData | null, current: PoolData): string | null {
  if (!previous) return null;
  const ids = new Set(current.matches.map((match) => match.id));
  const gone = previous.matches.filter((match) => !ids.has(match.id));
  if (gone.length === 0) return null;
  const teams = new Set(current.teams.map((team) => team.id));
  const goneTeams = previous.teams.filter((team) => !teams.has(team.id)).map((team) => team.name);
  const cause = goneTeams.length > 0 ? `équipes disparues ou renommées : ${goneTeams.join(', ')}` : 'aucune équipe disparue';
  return `${VANISHED_MATCHES}, poule ${current.pool} : ${gone.length} match(s) du fichier précédent n'existent plus (${cause}).`;
}

/** The pool files of data/ before this collection, `null` for a pool not collected yet. */
export async function previousPools(dataDir: string, pools: PoolData[]): Promise<(PoolData | null)[]> {
  return Promise.all(
    pools.map(async (data) => {
      const text = await readFile(poolFilePath(dataDir, data), 'utf8').catch(() => null);
      return text === null ? null : (JSON.parse(text) as PoolData);
    }),
  );
}

/**
 * Writes one file per pool (keeping the original dates of postponed matches), the clubs file and the halls file.
 * A file whose content is unchanged apart from `fetchedAt` is left untouched, so that `data/` only changes in git when the championship does.
 * Returns the paths actually written.
 */
export async function writeSeason(dataDir: string, season: Pick<Season, 'pools' | 'clubs' | 'venues'>): Promise<string[]> {
  const files = [
    ...(await Promise.all(
      season.pools.map(async (data) => {
        const path = poolFilePath(dataDir, data);
        const previous = await readFile(path, 'utf8').catch(() => null);
        return { path, data: keepOriginalDates(previous === null ? null : (JSON.parse(previous) as PoolData), data) };
      }),
    )),
    { path: clubsFilePath(dataDir, season.clubs), data: season.clubs },
    { path: venuesFilePath(dataDir, season.venues), data: season.venues },
  ];
  const written: string[] = [];
  for (const { path, data } of files) {
    const content = formatDataFile(data);
    const previous = await readFile(path, 'utf8').catch(() => null);
    if (previous !== null && withoutFetchedAt(previous) === withoutFetchedAt(content)) {
      continue;
    }
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(`${path}.tmp`, content, 'utf8');
    await rename(`${path}.tmp`, path);
    written.push(path);
  }
  return written;
}

/** An answer not worth trying again (redirect, 404…), unlike a network error or a server error. */
class PermanentError extends Error {}

/**
 * fetch() limited to one request at a time and at least `minIntervalMs` between two requests.
 * A network error, a timeout or a server error (5xx) is tried again `retries` times, `retryDelayMs`
 * later, still one request at a time: one hiccup of the source site should not fail a collection.
 * Any other answer than 200 (redirect, 404…) fails at once.
 */
export function politeFetcher(options: {
  minIntervalMs: number;
  retries?: number;
  retryDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}): FetchPage {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? Date.now;
  const retries = options.retries ?? 2;
  const retryDelayMs = options.retryDelayMs ?? 10_000;
  let lastStart = -Infinity;
  let queue: Promise<unknown> = Promise.resolve();

  const attempt = async (url: string): Promise<string> => {
    const wait = lastStart + options.minIntervalMs - now();
    if (wait > 0) {
      await sleep(wait);
    }
    lastStart = now();
    const response = await fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status >= 500) {
      throw new Error(`HTTP ${response.status} pour ${url}`);
    }
    if (response.status !== 200) {
      throw new PermanentError(`HTTP ${response.status} pour ${url}`);
    }
    return response.text();
  };

  return (url) => {
    const run = async (): Promise<string> => {
      for (let tries = 0; ; tries++) {
        try {
          return await attempt(url);
        } catch (error) {
          if (error instanceof PermanentError || tries >= retries) throw error;
          await sleep(retryDelayMs);
        }
      }
    };
    const result = queue.then(run, run);
    queue = result.catch(() => undefined);
    return result;
  };
}
