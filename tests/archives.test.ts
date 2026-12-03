import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PoolData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { parseArchiveMenu, pendingArchives } from '../scraper/archives.ts';
import { StructureError } from '../scraper/model.ts';
import { readFixture } from './helpers.ts';

const SOURCE = 'https://volley37-ufolep-fsgt.fr/';

describe('archive menu of the home page', () => {
  const pools = parseArchiveMenu(readFixture('home.html'), SOURCE);

  it('lists the 85 archived pools, 2009 to 2025 without 2019 and 2020', () => {
    expect(pools).toHaveLength(85);
    const seasons = [...new Set(pools.map((p) => p.season))];
    expect(seasons).toEqual([2009, 2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2021, 2022, 2023, 2024, 2025]);
    expect(pools.filter((p) => p.season === 2015).map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pools[0]).toEqual({ season: 2009, number: 1, url: `${SOURCE}?page_id=46&saison=2009&poule=1` });
  });

  it('fails clearly when the menu has no archive link', () => {
    expect(() => parseArchiveMenu('<html><body><a href="?page_id=19">Poule A</a></body></html>', SOURCE)).toThrow(StructureError);
  });
});

describe('collected archives in data/', () => {
  const dataDir = new URL('../data/', import.meta.url);
  const seasons = readdirSync(dataDir).filter((name) => /^\d{4}$/.test(name)).map(Number).sort();
  const files = seasons.flatMap((season) =>
    readdirSync(new URL(`${season}/`, dataDir))
      .filter((name) => name.startsWith('poule-'))
      .map((name) => ({ season, name, data: JSON.parse(readFileSync(new URL(`${season}/${name}`, dataDir), 'utf8')) as PoolData })),
  );

  it('has every archived pool of the menu', () => {
    const menu = parseArchiveMenu(readFixture('home.html'), SOURCE);
    const collected = new Set(files.map((f) => `${f.season}-${f.data.pool}`));
    const missing = menu.filter((p) => !collected.has(`${p.season}-${String.fromCharCode(64 + p.number)}`));
    expect(missing).toEqual([]);
  });

  it.each(files.map((f) => [`${f.season} ${f.name}`, f.data] as const))('%s: complete results, standings computable', (_, data) => {
    const ids = new Set(data.teams.map((t) => t.id));
    expect(ids.size).toBe(data.teams.length);
    for (const match of data.matches) {
      expect(ids.has(match.home) && ids.has(match.away)).toBe(true);
      const hasResult = match.status === 'validated' || match.status === 'played';
      expect(match.score === null).toBe(!hasResult);
    }
    expect(computeStandings(data)).toHaveLength(data.teams.length);
  });
});

describe('archived pools to collect', () => {
  const pools = parseArchiveMenu(readFixture('home.html'), SOURCE);

  it('skips the seasons already in data/, so that the season just ended keeps its postponements', () => {
    const pending = pendingArchives(pools, new Set([2024, 2025, 2026]), false);
    expect(new Set(pending.map((p) => p.season)).has(2025)).toBe(false);
    expect(pending.at(-1)!.season).toBe(2023);
  });

  it('collects them all again when forced', () => {
    expect(pendingArchives(pools, new Set([2024, 2025, 2026]), true)).toEqual(pools);
  });
});
