export type Leg = 'A' | 'R';

/** `missing`: the date has passed and no result has been entered (« Non connu » on the source site). */
export type MatchStatus = 'scheduled' | 'played' | 'validated' | 'postponed' | 'missing';

export interface Team {
  id: string;
  name: string;
  club: string;
}

export interface Postponement {
  rescheduled: boolean;
  requestedBy: string | null;
  /**
   * Date the match was planned on before the new one was set. The source site stops showing it then: our
   * collection keeps it from its previous file. Absent when unknown (moved before we first saw it, archives).
   */
  originalDate?: string;
}

export interface Match {
  id: string;
  leg: Leg;
  round: number;
  date: string;
  home: string;
  away: string;
  venue: string;
  /** Hall identifier on the source site (`data-gymnase`), the key of `venues.json`. */
  venueId: number | null;
  status: MatchStatus;
  sets: [number, number][];
  /**
   * Sets won by each side as published by the source site, null without a result. It equals the
   * set details, except after a forfeit declared once the match was played (players without a
   * licence, late score sheet…), where the site may rewrite it.
   */
  score: [number, number] | null;
  postponed: Postponement | null;
  forfeit: 'home' | 'away' | 'both' | null;
}

export interface PoolData {
  season: number;
  pool: string;
  fetchedAt: string;
  teams: Team[];
  matches: Match[];
}

export interface Club {
  /** Slug of the club name, e.g. "rs-saint-cyr". */
  id: string;
  /** Club name as it appears in team names, e.g. "ESO". */
  name: string;
  /** Name given on the source site's clubs page, e.g. "Etoile Sportive Oésienne", when it can be matched. */
  fullName: string | null;
  /** Town the club is listed under on the source site, when it can be matched. */
  town: string | null;
}

export interface ClubsData {
  season: number;
  fetchedAt: string;
  clubs: Club[];
}

export interface Venue {
  id: number;
  name: string;
  town: string;
}

export interface VenuesData {
  season: number;
  fetchedAt: string;
  venues: Venue[];
}
