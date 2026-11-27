import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CURRENT_POOLS,
  ScrapeError,
  USER_AGENT,
  formatPoolFile,
  politeFetcher,
  poolFilePath,
  scrapeCurrentSeason,
  writePools,
} from '../scraper/scrape.ts';
import { CAPTURED_AT, readFixture } from './helpers.ts';

const fixtureByUrl = new Map<string, string>(CURRENT_POOLS.map(({ pool, url }) => [url, `poule-${pool.toLowerCase()}.html`]));
const fromFixtures = async (url: string): Promise<string> => readFixture(fixtureByUrl.get(url) ?? 'missing');

describe('scrapeCurrentSeason', () => {
  it('reads the 6 pools of the season from the reference copies', async () => {
    const pools = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);
    expect(pools.map((p) => `${p.season}-${p.pool}`)).toEqual(['2026-A', '2026-B', '2026-C', '2026-D', '2026-E', '2026-F']);
  });

  it('fails as a whole, listing the faulty pool, when one page has changed', async () => {
    const broken = async (url: string) => {
      const html = await fromFixtures(url);
      return url.endsWith('page_id=23') ? html.replace('<div id="tabs-scores">', '<div>') : html;
    };
    await expect(scrapeCurrentSeason(broken, CAPTURED_AT)).rejects.toThrow(ScrapeError);
    await expect(scrapeCurrentSeason(broken, CAPTURED_AT)).rejects.toThrow(/Poule C/);
  });

  it('fails when a recomputed standings table differs from the site', async () => {
    const tampered = async (url: string) => {
      const html = await fromFixtures(url);
      return url.endsWith('page_id=27') ? html.replace('<td class="col_equipe">18</td>', '<td class="col_equipe">19</td>') : html;
    };
    await expect(scrapeCurrentSeason(tampered, CAPTURED_AT)).rejects.toThrow(/Poule E, classement différent du site : US Chambray 1 : points/);
  });
});

describe('writePools', () => {
  it('writes data/<season>/poule-<letter>.json, and does not rewrite a file when only fetchedAt changed', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'volley37-data-'));
    const pools = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);

    const first = await writePools(dataDir, pools);
    expect(first).toHaveLength(6);
    expect((await readdir(join(dataDir, '2026'))).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f'].map((l) => `poule-${l}.json`));

    const poolE = pools.find((p) => p.pool === 'E')!;
    const path = poolFilePath(dataDir, poolE);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(poolE);
    expect(await readFile(path, 'utf8')).toContain('[25, 20]');

    const later = pools.map((p) => ({ ...p, fetchedAt: '2026-11-27T09:00:00+01:00' }));
    expect(await writePools(dataDir, later)).toEqual([]);
    expect(JSON.parse(await readFile(path, 'utf8')).fetchedAt).toBe(CAPTURED_AT);

    const changed = later.map((p) => (p.pool === 'E' ? { ...p, matches: p.matches.slice(1) } : p));
    expect(await writePools(dataDir, changed)).toEqual([path]);
  });

  it('formats a file with a final newline', async () => {
    const pools = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);
    expect(formatPoolFile(pools[0]!).endsWith('}\n')).toBe(true);
  });
});

describe('politeFetcher', () => {
  it('sends one request at a time, spaced out, with the project User-Agent, and fails on a non-200 answer', async () => {
    let clock = 0;
    const starts: number[] = [];
    const agents: (string | null)[] = [];
    const fetchImpl = (async (_url: string, init?: RequestInit) => {
      starts.push(clock);
      agents.push(new Headers(init?.headers).get('User-Agent'));
      clock += 200;
      return new Response('ok', { status: starts.length === 3 ? 302 : 200 });
    }) as typeof fetch;
    const fetchPage = politeFetcher({
      minIntervalMs: 1_500,
      fetchImpl,
      now: () => clock,
      sleep: async (ms) => {
        clock += ms;
      },
    });

    const results = await Promise.allSettled([fetchPage('u1'), fetchPage('u2'), fetchPage('u3')]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled', 'rejected']);
    expect(starts).toEqual([0, 1_500, 3_000]);
    expect(agents.every((a) => a === USER_AGENT)).toBe(true);
  });
});
