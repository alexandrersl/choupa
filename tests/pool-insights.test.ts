import { describe, expect, it } from 'vitest';
import { computeStandings } from '../core/standings.ts';
import { rankHistory, zoneGap } from '../site/lib/pool-insights.ts';
import { buildSeason } from '../site/lib/views.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const season = buildSeason(pools);
const poolE = season.pools.find((p) => p.pool === 'E')!;
const rows = computeStandings(poolE);
const zones = { up: 2, down: 2 };

describe('gap to the promotion and relegation places', () => {
  it('measures a team in the middle against both zones', () => {
    const middle = rows[5]!;
    const toUp = rows[1]!.points - middle.points;
    const toDown = middle.points - rows[10]!.points;
    expect(zoneGap(rows, zones, middle.team)).toBe(
      `${middle.name}, 6e : ${toUp} pt${toUp > 1 ? 's' : ''} de retard sur la 2e place (montée), ${toDown} pt${toDown > 1 ? 's' : ''} d’avance sur la 11e place (descente).`,
    );
  });

  it('tells a team in a zone how far the next place is, and says nothing without zones', () => {
    const first = rows[0]!;
    expect(zoneGap(rows, zones, first.team)).toMatch(new RegExp(`^${first.name}, 1er : en place de montée, .* sur la 3e place\\.$`));
    expect(zoneGap(rows, zones, rows[11]!.team)).toMatch(/: en place de descente, .* sur la 10e place\.$/);
    expect(zoneGap(rows, { up: 0, down: 2 }, rows[5]!.team)).not.toContain('montée');
    expect(zoneGap(rows, { up: 0, down: 0 }, rows[5]!.team)).toBeNull();
    const tied = rows.map((r) => ({ ...r, points: 10 }));
    expect(zoneGap(tied, zones, tied[5]!.team)).toContain('à égalité de points avec la 2e place (montée)');
  });
});

describe('rank history of a pool', () => {
  it('gives the rank of each team at the end of every round over, in the current order', () => {
    const history = rankHistory(poolE, '2026-11-26');
    expect(history.labels.length).toBeGreaterThan(0);
    expect(history.labels[0]).toBe('J1');
    expect(history.series.map((s) => s.team)).toEqual(computeStandings({ ...poolE }).map((r) => r.team));
    for (const s of history.series) expect(s.ranks).toHaveLength(history.labels.length);
    // Every column is a full ranking.
    for (let i = 0; i < history.labels.length; i++) {
      expect(history.series.map((s) => s.ranks[i]).sort((a, b) => a! - b!)).toEqual(rows.map((r) => r.rank));
    }
  });

  it('has no column before the first result', () => {
    const empty = { ...poolE, matches: poolE.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) };
    expect(rankHistory(empty, '2026-11-26').labels).toEqual([]);
  });
});
