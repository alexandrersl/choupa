import { absoluteUrl, loadCurrentSeason, matchPath } from './data.ts';
import { teamCalendar } from './ics.ts';

export const teamIds = (): string[] => [...loadCurrentSeason().teamById.keys()];

/** The .ics response of a team's calendar, with or without a reminder before each match. */
export function teamCalendarFile(teamId: string, reminder: boolean): Response {
  const season = loadCurrentSeason();
  const { team, pool } = season.teamById.get(teamId)!;
  const body = teamCalendar({
    team,
    pool: pool.pool,
    season: season.season,
    matches: pool.matches.filter((m) => m.home === team.id || m.away === team.id),
    teams: new Map(pool.teams.map((t) => [t.id, t])),
    venues: season.venueById,
    fetchedAt: pool.fetchedAt,
    matchUrl: (matchId) => absoluteUrl(matchPath(matchId)),
    reminder,
  });
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
