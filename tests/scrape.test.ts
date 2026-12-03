import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLUBS_URL,
  CURRENT_POOLS,
  PLANS_URL,
  ScrapeError,
  USER_AGENT,
  clubsFilePath,
  venuesFilePath,
  formatDataFile,
  keepOriginalDates,
  politeFetcher,
  poolFilePath,
  scrapeCurrentSeason,
  VANISHED_MATCHES,
  vanishedMatches,
  writeSeason,
} from '../scraper/scrape.ts';
import type { Match, PoolData } from '../core/model.ts';
import { CAPTURED_AT, readFixture } from './helpers.ts';

const fixtureByUrl = new Map<string, string>([
  ...CURRENT_POOLS.map(({ pool, url }) => [url, `poule-${pool.toLowerCase()}.html`] as const),
  [CLUBS_URL, 'clubs.html'],
  [PLANS_URL, 'plans.html'],
]);
const fromFixtures = async (url: string): Promise<string> => readFixture(fixtureByUrl.get(url) ?? 'missing');

describe('scrapeCurrentSeason', () => {
  it('reads the 6 pools of the season and the clubs from the reference copies', async () => {
    const { pools, clubs, warnings } = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);
    expect(pools.map((p) => `${p.season}-${p.pool}`)).toEqual(['2026-A', '2026-B', '2026-C', '2026-D', '2026-E', '2026-F']);
    expect(clubs.clubs).toHaveLength(25);
    expect(warnings).toEqual([]);
  });

  it('fails when the clubs page has changed', async () => {
    const broken = async (url: string) => {
      const html = await fromFixtures(url);
      return url === CLUBS_URL ? html.replace('<div class="clubs">', '<div class="autre">') : html;
    };
    await expect(scrapeCurrentSeason(broken, CAPTURED_AT)).rejects.toThrow(/Clubs et gymnases .*div\.clubs/);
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

describe('writeSeason', () => {
  it('writes data/<season>/poule-<letter>.json and clubs.json, and does not rewrite a file when only fetchedAt changed', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'volley37-data-'));
    const { pools, clubs, venues } = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);

    const first = await writeSeason(dataDir, { pools, clubs, venues });
    expect(first).toHaveLength(8);
    expect((await readdir(join(dataDir, '2026'))).sort()).toEqual([
      'clubs.json',
      ...['a', 'b', 'c', 'd', 'e', 'f'].map((l) => `poule-${l}.json`),
      'venues.json',
    ]);
    expect(JSON.parse(await readFile(clubsFilePath(dataDir, clubs), 'utf8'))).toEqual(clubs);
    expect(JSON.parse(await readFile(venuesFilePath(dataDir, venues), 'utf8'))).toEqual(venues);

    const poolE = pools.find((p) => p.pool === 'E')!;
    const path = poolFilePath(dataDir, poolE);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(poolE);
    expect(await readFile(path, 'utf8')).toContain('[25, 20]');

    const laterAt = '2026-11-27T09:00:00+01:00';
    const later = pools.map((p) => ({ ...p, fetchedAt: laterAt }));
    expect(
      await writeSeason(dataDir, { pools: later, clubs: { ...clubs, fetchedAt: laterAt }, venues: { ...venues, fetchedAt: laterAt } }),
    ).toEqual([]);
    expect(JSON.parse(await readFile(path, 'utf8')).fetchedAt).toBe(CAPTURED_AT);

    const changed = later.map((p) => (p.pool === 'E' ? { ...p, matches: p.matches.slice(1) } : p));
    expect(await writeSeason(dataDir, { pools: changed, clubs, venues })).toEqual([path]);
  });

  it('keeps the original date of a postponed match once its new date is set, from one collection to the next', async () => {
    const dataDir = await mkdtemp(join(tmpdir(), 'volley37-data-'));
    const { pools, clubs, venues } = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);
    const poolE = pools.find((p) => p.pool === 'E')!;
    const target = poolE.matches.find((m) => m.status === 'scheduled' && !m.postponed)!;
    const withTarget = (change: (m: Match) => Match) =>
      pools.map((p) => (p === poolE ? { ...p, matches: p.matches.map((m) => (m.id === target.id ? change(m) : m)) } : p));
    const read = async () =>
      (JSON.parse(await readFile(poolFilePath(dataDir, poolE), 'utf8')) as PoolData).matches.find((m) => m.id === target.id)!;

    await writeSeason(dataDir, { pools: withTarget((m) => ({ ...m, status: 'postponed', postponed: { rescheduled: false, requestedBy: null } })), clubs, venues });
    expect((await read()).postponed).toEqual({ rescheduled: false, requestedBy: null });

    const moved = { status: 'postponed' as const, date: '2027-02-15T20:30:00+01:00', postponed: { rescheduled: true, requestedBy: null } };
    await writeSeason(dataDir, { pools: withTarget((m) => ({ ...m, ...moved })), clubs, venues });
    expect((await read()).postponed?.originalDate).toBe(target.date);

    // Moved again, then played: the first date stays.
    await writeSeason(dataDir, { pools: withTarget((m) => ({ ...m, ...moved, date: '2027-03-01T20:30:00+01:00' })), clubs, venues });
    await writeSeason(dataDir, { pools: withTarget((m) => ({ ...m, ...moved, status: 'validated' })), clubs, venues });
    expect((await read()).postponed?.originalDate).toBe(target.date);
  });

  it('does not guess an original date it never saw', () => {
    const pool = (date: string, postponed: Match['postponed']): PoolData => ({
      season: 2026,
      pool: 'E',
      fetchedAt: CAPTURED_AT,
      teams: [],
      matches: [{ id: 'm', leg: 'A', round: 1, date, home: 'a', away: 'b', venue: 'G', venueId: null, status: 'postponed', sets: [], score: null, postponed, forfeit: null }],
    });
    const moved = pool('2027-02-15T20:30:00+01:00', { rescheduled: true, requestedBy: null });
    expect(keepOriginalDates(null, moved).matches[0]!.postponed).toEqual({ rescheduled: true, requestedBy: null });
    // Already moved the first time we saw it.
    expect(keepOriginalDates(moved, pool('2027-02-16T20:30:00+01:00', { rescheduled: true, requestedBy: null })).matches[0]!.postponed?.originalDate).toBeUndefined();
    // Postponed without a new date yet: its date is still the original one.
    expect(keepOriginalDates(pool('2026-11-16T20:30:00+01:00', null), pool('2026-11-16T20:30:00+01:00', { rescheduled: false, requestedBy: null })).matches[0]!.postponed?.originalDate).toBeUndefined();
  });

  it('formats a file with a final newline', async () => {
    const { pools } = await scrapeCurrentSeason(fromFixtures, CAPTURED_AT);
    expect(formatDataFile(pools[0]!).endsWith('}\n')).toBe(true);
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

  const flaky = (answers: (number | 'network')[]) => {
    let clock = 0;
    const starts: number[] = [];
    const fetchImpl = (async () => {
      starts.push(clock);
      const answer = answers[starts.length - 1] ?? 200;
      if (answer === 'network') throw new TypeError('fetch failed');
      return new Response('ok', { status: answer });
    }) as unknown as typeof fetch;
    const fetchPage = politeFetcher({
      minIntervalMs: 1_500,
      retryDelayMs: 10_000,
      fetchImpl,
      now: () => clock,
      sleep: async (ms) => {
        clock += ms;
      },
    });
    return { fetchPage, starts };
  };

  it('tries again after a network error or a server error, still spaced out', async () => {
    const { fetchPage, starts } = flaky(['network', 503, 200]);
    await expect(fetchPage('u1')).resolves.toBe('ok');
    expect(starts).toEqual([0, 10_000, 20_000]);
  });

  it('gives up after two more tries', async () => {
    const { fetchPage, starts } = flaky([503, 503, 503, 200]);
    await expect(fetchPage('u1')).rejects.toThrow('HTTP 503 pour u1');
    expect(starts).toHaveLength(3);
  });

  it('does not try again a redirect or a missing page', async () => {
    const { fetchPage, starts } = flaky([302, 404]);
    await expect(fetchPage('u1')).rejects.toThrow('HTTP 302');
    await expect(fetchPage('u2')).rejects.toThrow('HTTP 404');
    expect(starts).toHaveLength(2);
  });
});

describe('vanishedMatches', () => {
  const current = async (): Promise<PoolData> => (await scrapeCurrentSeason(fromFixtures, CAPTURED_AT)).pools.find((p) => p.pool === 'E')!;

  it('reports nothing for a first collection or unchanged ids', async () => {
    const pool = await current();
    expect(vanishedMatches(null, pool)).toBeNull();
    expect(vanishedMatches(pool, pool)).toBeNull();
  });

  it('names the team whose matches changed id, e.g. after a rename on the source site', async () => {
    const pool = await current();
    const renamed = 'rs-saint-cyr-4';
    const after: PoolData = {
      ...pool,
      teams: pool.teams.map((t) => (t.id === renamed ? { ...t, id: 'rs-st-cyr-4', name: 'RS St-Cyr 4' } : t)),
      matches: pool.matches.map((m) => ({ ...m, id: m.id.replace(renamed, 'rs-st-cyr-4') })),
    };
    const played = pool.matches.filter((m) => m.home === renamed || m.away === renamed).length;
    expect(vanishedMatches(pool, after)).toBe(
      `${VANISHED_MATCHES}, poule E : ${played} match(s) du fichier précédent n'existent plus (équipes disparues ou renommées : RS Saint-Cyr 4).`,
    );
  });
});

it('the collection workflow looks for the warning of vanishedMatches', async () => {
  const workflow = await readFile(new URL('../.github/workflows/collect.yml', import.meta.url), 'utf8');
  expect(workflow).toContain(`grep -q '${VANISHED_MATCHES}' scrape.log`);
});
