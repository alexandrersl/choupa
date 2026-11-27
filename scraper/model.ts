export type Leg = 'A' | 'R';

export type MatchStatus = 'scheduled' | 'played' | 'validated' | 'postponed';

export interface Team {
  id: string;
  name: string;
  club: string;
}

export interface Postponement {
  rescheduled: boolean;
  requestedBy: string | null;
}

export interface Match {
  id: string;
  leg: Leg;
  round: number;
  date: string;
  home: string;
  away: string;
  venue: string;
  status: MatchStatus;
  sets: [number, number][];
  postponed: Postponement | null;
  forfeit: 'home' | 'away' | null;
}

export interface PoolData {
  season: number;
  pool: string;
  fetchedAt: string;
  teams: Team[];
  matches: Match[];
}

/** One line of the standings table as displayed by the source site. */
export interface SiteStandingRow {
  rank: number;
  name: string;
  points: number;
  played: number;
  won: number;
  lost: number;
  setsWon: number;
  setsLost: number;
  pointsWon: number;
  pointsLost: number;
  ratioRank: number;
}

/** Thrown when a page no longer looks like the pages described in docs/source-structure.md. */
export class StructureError extends Error {
  override name = 'StructureError';
}
