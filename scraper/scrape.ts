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
      const { data, siteStandings } = parsePoolPage(await fetchPage(url), fetchedAt);
      if (data.pool !== pool) {
        problems.push(`${url} : la page affiche la poule ${data.pool}, poule ${pool} attendue`);
        continue;
      }
      const comparison = compareWithSite(computeStandings(data), siteStandings);
      problems.push(...comparison.differences.map((d) => `Poule ${pool}, classement différent du site : ${d}`));
      warnings.push(...comparison.warnings.map((w) => `Poule ${pool}, ${w}`));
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
 * Writes one file per pool, the clubs file and the halls file. A file whose content is unchanged apart from
 * `fetchedAt` is left untouched, so that `data/` only changes in git when the championship does.
 * Returns the paths actually written.
 */
export async function writeSeason(dataDir: string, season: Pick<Season, 'pools' | 'clubs' | 'venues'>): Promise<string[]> {
  const files = [
    ...season.pools.map((data) => ({ path: poolFilePath(dataDir, data), data })),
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

/** fetch() limited to one request at a time and at least `minIntervalMs` between two requests. */
export function politeFetcher(options: {
  minIntervalMs: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}): FetchPage {
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? Date.now;
  let lastStart = -Infinity;
  let queue: Promise<unknown> = Promise.resolve();

  return (url) => {
    const run = async (): Promise<string> => {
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
      if (response.status !== 200) {
        throw new Error(`HTTP ${response.status} pour ${url}`);
      }
      return response.text();
    };
    const result = queue.then(run, run);
    queue = result.catch(() => undefined);
    return result;
  };
}
