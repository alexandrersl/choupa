import { describe, expect, it } from 'vitest';
import type { Match, PoolData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { eveningTitle } from '../site/lib/dates.ts';
import { EVENING_MAX_AGE, lastEvening, UPSET_GAP } from '../site/lib/evening.ts';
import { buildSeason, hasResult } from '../site/lib/views.ts';
import { CURRENT_POOL_FIXTURES, parseFixture } from './helpers.ts';

const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const season = buildSeason(pools);

function withMatch(pool: PoolData, match: Partial<Match> & Pick<Match, 'home' | 'away' | 'date' | 'sets'>): PoolData[] {
  const added: Match = {
    id: `test-${match.home}-${match.away}`,
    leg: 'R',
    round: 9,
    venue: 'Gymnase',
    venueId: 1,
    status: 'validated',
    postponed: null,
    forfeit: null,
    score: null,
    ...match,
  };
  return pools.map((p) => (p.pool === pool.pool ? { ...p, matches: [...p.matches, added] } : p));
}

describe('evening recap of the home page', () => {
  it('takes the latest evening with a result, all its matches once the day is over', () => {
    const recap = lastEvening(season, '2026-11-26')!;
    expect(recap.day).toBe('2026-11-25');
    expect(recap.results).toBe(12);
    expect(recap.matches.length).toBeGreaterThan(recap.results);
    expect(recap.matches.every(({ match }) => match.date.startsWith('2026-11-25'))).toBe(true);
    expect(recap.matches.slice(0, recap.results).every(({ match }) => hasResult(match))).toBe(true);
  });

  it('leaves out the matches still to play on the evening itself', () => {
    const recap = lastEvening(season, '2026-11-25')!;
    expect(recap.matches).toHaveLength(recap.results);
  });

  it('says nothing about an evening older than a few days', () => {
    expect(lastEvening(season, '2026-11-29')).not.toBeNull();
    expect(lastEvening(season, `2026-11-${25 + EVENING_MAX_AGE + 1}`)).toBeNull();
    const notStarted = buildSeason(pools.map((p) => ({ ...p, matches: p.matches.map((m) => ({ ...m, status: 'scheduled' as const, sets: [], score: null })) })));
    expect(lastEvening(notStarted, '2026-11-26')).toBeNull();
  });

  it('tells a new pool leader', () => {
    const recap = lastEvening(season, '2026-11-26')!;
    for (const { pool, leader, previous } of recap.leaders) {
      const data = season.pools.find((p) => p.pool === pool)!;
      const until = (day: string) => computeStandings({ ...data, matches: data.matches.filter((m) => hasResult(m) && m.date.slice(0, 10) <= day) });
      expect(until('2026-11-24')[0]!.team).toBe(previous.id);
      expect(until('2026-11-25')[0]!.team).toBe(leader.id);
    }
    expect(recap.leaders.map((l) => l.pool)).toEqual(['C', 'D', 'F']);
  });

  it('tells five-set matches', () => {
    const recap = lastEvening(season, '2026-11-26')!;
    expect(recap.tiebreaks.length).toBeGreaterThan(0);
    for (const { match, winner } of recap.tiebreaks) {
      expect(match.sets).toHaveLength(5);
      expect([match.home, match.away]).toContain(winner.id);
    }
  });

  it('tells a team beating one well above it, once, rather than as a five-set match', () => {
    const pool = season.pools.find((p) => p.pool === 'C')!;
    // Ranks say too little before three matches each.
    const rows = computeStandings(pool).filter((r) => r.played >= 3);
    const top = rows[0]!;
    const bottom = rows.at(-1)!;
    expect(bottom.rank - top.rank).toBeGreaterThanOrEqual(UPSET_GAP);
    const sets: [number, number][] = [[25, 20], [20, 25], [25, 22], [18, 25], [15, 10]];
    const upset = buildSeason(withMatch(pool, { home: bottom.team, away: top.team, date: '2026-11-27T20:30:00+01:00', sets }));
    const recap = lastEvening(upset, '2026-11-28')!;
    expect(recap.day).toBe('2026-11-27');
    expect(recap.upsets).toHaveLength(1);
    expect(recap.upsets[0]).toMatchObject({ pool: 'C', winnerRank: bottom.rank, loserRank: top.rank, score: [3, 2] });
    expect(recap.upsets[0]!.winner.id).toBe(bottom.team);
    expect(recap.tiebreaks).toEqual([]);
  });

  it('is no surprise when the favourite wins', () => {
    const pool = season.pools.find((p) => p.pool === 'E')!;
    const rows = computeStandings(pool);
    const sets: [number, number][] = [[25, 20], [25, 20], [25, 20]];
    const usual = buildSeason(withMatch(pool, { home: rows[0]!.team, away: rows.at(-1)!.team, date: '2026-11-27T20:30:00+01:00', sets }));
    expect(lastEvening(usual, '2026-11-28')!.upsets).toEqual([]);
  });

  it('names the evening from the day it is read', () => {
    expect(eveningTitle('2026-12-17', '2026-12-17')).toBe('Ce soir');
    expect(eveningTitle('2026-12-17', '2026-12-18')).toBe('La soirée d’hier');
    expect(eveningTitle('2026-12-18', '2026-12-21')).toBe('La soirée de vendredi');
  });
});
