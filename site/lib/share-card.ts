import type { Match, Team, Venue } from '../../core/model.ts';
import { dayOf, longDay, timeOf } from './dates.ts';
import { badgeLabel, clubHue } from './teams.ts';
import { awaitingDate, hasResult } from './match-status.ts';
import { outcomeFor, setScore } from './views.ts';

export interface CardSide {
  name: string;
  badge: string;
  hue: number;
  /** Sets won, null without a result. */
  sets: number | null;
  /** Lost the match: shown greyed. */
  lost: boolean;
  forfeit: boolean;
}

/** What the preview image of a match page shows when the page is shared. */
export interface MatchCard {
  /** Pool and round, e.g. "Poule E · Journée 5 aller". */
  context: string;
  home: CardSide;
  away: CardSide;
  /** Score of each set, e.g. "25-20"; empty without a result. */
  sets: string[];
  status: string;
  /** Date, then hall for a match still to play. */
  lines: string[];
}

const capitalize = (text: string): string => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export function matchCard(match: Match, pool: string, home: Team, away: Team, venue: Venue | null): MatchCard {
  const played = hasResult(match);
  const [homeSets, awaySets] = setScore(match);
  const side = (team: Team, which: 'home' | 'away', sets: number): CardSide => ({
    name: team.name,
    badge: badgeLabel(team),
    hue: clubHue(team.club),
    sets: played ? sets : null,
    lost: outcomeFor(match, which) === 'D',
    forfeit: match.forfeit === which || match.forfeit === 'both',
  });
  const day = capitalize(longDay(dayOf(match.date)));
  const waitingForDate = awaitingDate(match);
  const place = venue ? `${venue.name}, ${venue.town}` : match.venue;

  let status: string;
  let lines: string[];
  if (played) {
    status =
      match.forfeit === 'both'
        ? 'Double forfait'
        : match.forfeit
          ? `Forfait de ${(match.forfeit === 'home' ? home : away).name}`
          : match.status === 'played'
            ? 'Résultat à valider'
            : 'Terminé';
    lines = [day];
  } else if (waitingForDate) {
    status = 'Reporté, date à fixer';
    lines = [place];
  } else if (match.status === 'missing') {
    status = 'Résultat non connu';
    lines = [day];
  } else {
    status = match.postponed ? 'Reporté à une nouvelle date' : 'À venir';
    lines = [`${day} à ${timeOf(match.date)}`, place];
  }

  return {
    context: `Poule ${pool} · Journée ${match.round} ${match.leg === 'A' ? 'aller' : 'retour'}`,
    home: side(home, 'home', homeSets),
    away: side(away, 'away', awaySets),
    sets: played ? match.sets.map(([h, a]) => `${h}-${a}`) : [],
    status,
    lines,
  };
}

/**
 * Short token that changes with what the card shows. Messaging apps keep a shared preview image by its
 * address: adding the token to it makes them fetch the new image once the result is in.
 */
export function cardVersion(card: MatchCard): string {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(card)) {
    hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}
