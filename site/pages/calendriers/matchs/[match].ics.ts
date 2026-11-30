import type { APIRoute } from 'astro';
import { absoluteUrl, loadCurrentSeason, matchPath } from '../../../lib/data.ts';
import { matchCalendar } from '../../../lib/ics.ts';
import { matchById } from '../../../lib/views.ts';

export function getStaticPaths() {
  return loadCurrentSeason().pools.flatMap((pool) => pool.matches.map((match) => ({ params: { match: match.id } })));
}

export const GET: APIRoute = ({ params }) => {
  const season = loadCurrentSeason();
  const { match, pool } = matchById(season, params.match!);
  const body = matchCalendar(
    match,
    {
      pool: pool.pool,
      teams: new Map(pool.teams.map((t) => [t.id, t])),
      venues: season.venueById,
      matchUrl: (id) => absoluteUrl(matchPath(id)),
    },
    pool.fetchedAt,
  );
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
