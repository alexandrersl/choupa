import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { PoolData } from '../core/model.ts';
import { parsePoolPage } from './parse-pool.ts';
import { computeStandings } from '../core/standings.ts';
import { compareWithSite } from './compare.ts';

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

export type FetchPage = (url: string) => Promise<string>;

export class ScrapeError extends Error {
  override name = 'ScrapeError';
}

/**
 * Fetches and reads every pool of the current season. Fails, with every problem listed,
 * if a page cannot be read or if a recomputed standings table differs from the site's.
 */
export async function scrapeCurrentSeason(fetchPage: FetchPage, fetchedAt: string): Promise<PoolData[]> {
  const pools: PoolData[] = [];
  const problems: string[] = [];
  for (const { pool, url } of CURRENT_POOLS) {
    try {
      const { data, siteStandings } = parsePoolPage(await fetchPage(url), fetchedAt);
      if (data.pool !== pool) {
        problems.push(`${url} : la page affiche la poule ${data.pool}, poule ${pool} attendue`);
        continue;
      }
      const differences = compareWithSite(computeStandings(data), siteStandings);
      problems.push(...differences.map((d) => `Poule ${pool}, classement différent du site : ${d}`));
      pools.push(data);
    } catch (error) {
      problems.push(`Poule ${pool} (${url}) : ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  const seasons = new Set(pools.map((p) => p.season));
  if (seasons.size > 1) {
    problems.push(`Les poules n'ont pas toutes la même saison : ${[...seasons].join(', ')}`);
  }
  if (problems.length > 0) {
    throw new ScrapeError(`Collecte interrompue, aucun fichier écrit :\n- ${problems.join('\n- ')}`);
  }
  return pools;
}

export function poolFilePath(dataDir: string, data: Pick<PoolData, 'season' | 'pool'>): string {
  return join(dataDir, String(data.season), `poule-${data.pool.toLowerCase()}.json`);
}

/** JSON with each set kept on one line, e.g. [25, 20]. */
export function formatPoolFile(data: PoolData): string {
  return `${JSON.stringify(data, null, 2).replace(/\[\s+(-?\d+),\s+(-?\d+)\s+\]/g, '[$1, $2]')}\n`;
}

const withoutFetchedAt = (text: string): string => {
  const { fetchedAt: _, ...rest } = JSON.parse(text) as PoolData;
  return JSON.stringify(rest);
};

/**
 * Writes one file per pool. A file whose content is unchanged apart from `fetchedAt` is left
 * untouched, so that `data/` only changes in git when the championship does.
 * Returns the paths actually written.
 */
export async function writePools(dataDir: string, pools: PoolData[]): Promise<string[]> {
  const written: string[] = [];
  for (const data of pools) {
    const path = poolFilePath(dataDir, data);
    const content = formatPoolFile(data);
    const previous = await readFile(path, 'utf8').catch(() => null);
    if (previous !== null && withoutFetchedAt(previous) === withoutFetchedAt(content)) {
      continue;
    }
    await mkdir(join(dataDir, String(data.season)), { recursive: true });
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
