import type { PoolData } from '../../core/model.ts';
import { computeStandings, type StandingRow } from '../../core/standings.ts';
import { dayOf, type DayKey } from './dates.ts';
import { hasResult, roundsOf } from './views.ts';

const place = (rank: number): string => `la ${rank === 1 ? '1re' : `${rank}e`} place`;
const points = (n: number): string => `${n} pt${n > 1 ? 's' : ''}`;

/**
 * Points between a team and the promotion and relegation places, e.g. "RS Saint-Cyr 4, 7e : 7 pts de retard sur
 * la 2e place (montée), 6 pts d'avance sur la 11e place (descente)." Points only: matches in hand are not counted,
 * and at equal points the number of wins decides. `null` without zones.
 */
export function zoneGap(rows: StandingRow[], zones: { up: number; down: number }, teamId: string): string | null {
  const row = rows.find((r) => r.team === teamId);
  const gaps = zoneGapParts(rows, zones, teamId);
  return row && gaps ? `${row.name}, ${row.rank === 1 ? '1er' : `${row.rank}e`} : ${gaps}.` : null;
}

/** The gaps alone, e.g. "7 pts de retard sur la 2e place (montée), 6 pts d'avance sur la 11e place (descente)". */
export function zoneGapParts(rows: StandingRow[], zones: { up: number; down: number }, teamId: string): string | null {
  const row = rows.find((r) => r.team === teamId);
  if (!row || (zones.up === 0 && zones.down === 0)) return null;
  const lastSafe = rows.length - zones.down;
  const gap = (rank: number): string => {
    const d = row.points - rows[rank - 1]!.points;
    if (d === 0) return `à égalité de points avec ${place(rank)}`;
    return d > 0 ? `${points(d)} d’avance sur ${place(rank)}` : `${points(-d)} de retard sur ${place(rank)}`;
  };
  const parts: string[] = [];
  if (row.rank <= zones.up) parts.push(`en place de montée, ${gap(zones.up + 1)}`);
  else if (row.rank > lastSafe) parts.push(`en place de descente, ${gap(lastSafe)}`);
  else {
    if (zones.up > 0) parts.push(`${gap(zones.up)} (montée)`);
    if (zones.down > 0) parts.push(`${gap(lastSafe + 1)} (descente)`);
  }
  return parts.join(', ');
}

/**
 * Matches each team is behind with, by team id: no result although their round is over (postponed, or result not
 * entered yet). Teams without such a match are left out.
 */
export function lateMatches(pool: PoolData, today: DayKey): Map<string, number> {
  const late = new Map<string, number>();
  for (const round of roundsOf(pool, today)) {
    if (round.lastDay >= today) continue;
    for (const match of round.matches) {
      if (hasResult(match)) continue;
      for (const team of [match.home, match.away]) late.set(team, (late.get(team) ?? 0) + 1);
    }
  }
  return late;
}

export interface RankHistory {
  /** One column per round over ("J1", "J2"…), then "Auj." for the results since ("Fin" after the season). */
  labels: string[];
  /** Teams in their current order, with their rank in each column. */
  series: { team: string; name: string; ranks: number[] }[];
}

/** Rank of every team at the end of each round over, from the results dated up to its last day. */
export function rankHistory(pool: PoolData, today: DayKey): RankHistory {
  const played = pool.matches.filter(hasResult);
  const standingsUpTo = (day: DayKey | null): StandingRow[] =>
    computeStandings({ ...pool, matches: day ? played.filter((m) => dayOf(m.date) <= day) : played });
  const columns: { label: string; rows: StandingRow[] }[] = [];
  let lastOver: DayKey | null = null;
  const rounds = roundsOf(pool, today);
  for (const [index, round] of rounds.entries()) {
    if (round.lastDay >= today) continue;
    lastOver = round.lastDay;
    if (played.some((m) => dayOf(m.date) <= round.lastDay)) columns.push({ label: `J${index + 1}`, rows: standingsUpTo(round.lastDay) });
  }
  const since: DayKey | null = lastOver;
  if (played.some((m) => since === null || dayOf(m.date) > since)) columns.push({ label: lastOver === rounds.at(-1)?.lastDay ? 'Fin' : 'Auj.', rows: standingsUpTo(null) });
  const final = columns.at(-1)?.rows ?? computeStandings(pool);
  return {
    labels: columns.map((c) => c.label),
    series: final.map((row) => ({
      team: row.team,
      name: row.name,
      ranks: columns.map((c) => c.rows.find((r) => r.team === row.team)!.rank),
    })),
  };
}
