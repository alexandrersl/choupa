import type { APIRoute } from 'astro';
import { absoluteUrl, loadCurrentSeason } from '../../lib/data.ts';
import { teamCalendar } from '../../lib/ics.ts';

export function getStaticPaths() {
  return [...loadCurrentSeason().teamById.keys()].map((team) => ({ params: { team } }));
}

export const GET: APIRoute = ({ params }) => {
  const season = loadCurrentSeason();
  const { team, pool } = season.teamById.get(params.team!)!;
  const body = teamCalendar({
    team,
    pool: pool.pool,
    season: season.season,
    matches: pool.matches.filter((m) => m.home === team.id || m.away === team.id),
    teams: new Map(pool.teams.map((t) => [t.id, t])),
    venues: season.venueById,
    fetchedAt: pool.fetchedAt,
    pageUrl: absoluteUrl(`equipes/${team.id}/`),
  });
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
