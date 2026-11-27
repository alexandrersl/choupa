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
