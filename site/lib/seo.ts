import type { Match, Team, Venue } from '../../core/model.ts';
import { awaitingDate, hasResult } from './match-status.ts';
import type { VenuePlace } from './places.ts';
import { setScore } from './views.ts';

/** Duration given to search engines, as in the calendars. */
const DURATION_MS = 2 * 60 * 60 * 1000;

/**
 * Structured data of a match page (schema.org SportsEvent, JSON-LD), read by search engines. A postponed match
 * without a new date is marked postponed; one moved to a new date, rescheduled.
 */
export function matchEventData(input: {
  match: Match;
  pool: string;
  home: Team;
  away: Team;
  venue: Venue | null;
  place: VenuePlace | null;
  url: string;
  image: string;
}): Record<string, unknown> {
  const { match, pool, home, away, venue, place, url, image } = input;
  const [homeSets, awaySets] = setScore(match);
  const status = awaitingDate(match)
    ? 'EventPostponed'
    : match.postponed?.rescheduled
      ? 'EventRescheduled'
      : 'EventScheduled';
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: `${home.name} - ${away.name}`,
    description: hasResult(match)
      ? `Poule ${pool}, journée ${match.round} : ${homeSets}-${awaySets}.`
      : `Championnat de volley UFOLEP-FSGT d’Indre-et-Loire, poule ${pool}, journée ${match.round}.`,
    sport: 'Volley-ball',
    startDate: match.date,
    endDate: new Date(new Date(match.date).getTime() + DURATION_MS).toISOString(),
    eventStatus: `https://schema.org/${status}`,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    ...(match.postponed?.originalDate ? { previousStartDate: match.postponed.originalDate } : {}),
    homeTeam: { '@type': 'SportsTeam', name: home.name },
    awayTeam: { '@type': 'SportsTeam', name: away.name },
    competitor: [
      { '@type': 'SportsTeam', name: home.name },
      { '@type': 'SportsTeam', name: away.name },
    ],
    location: {
      '@type': 'Place',
      name: venue?.name ?? match.venue,
      address: {
        '@type': 'PostalAddress',
        ...(place?.address ? { streetAddress: place.address } : {}),
        ...(venue ? { addressLocality: venue.town } : {}),
        addressRegion: 'Indre-et-Loire',
        addressCountry: 'FR',
      },
      ...(place && place.precision !== 'town' ? { geo: { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lon } } : {}),
    },
    organizer: { '@type': 'SportsOrganization', name: 'Championnat de volley UFOLEP-FSGT d’Indre-et-Loire', url: 'https://volley37-ufolep-fsgt.fr/' },
    image,
    url,
  };
}

/**
 * Pages listed in the sitemap: every page but the fragments loaded by the pages (`jours/`, `mon-equipe/`,
 * `choisir-equipe/`), the week pages, which repeat the matches page for browsers without JavaScript, and 404.
 */
export function sitemapPaths(pathnames: string[]): string[] {
  const left = /(^|\/)(matchs\/(jours|semaine)\/|mon-equipe\/|choisir-equipe\/|404)/;
  return [...new Set(pathnames.map((p) => p.replace(/^\/+/, '')))].filter((p) => !left.test(p)).sort();
}

/** Sitemap XML (sitemaps.org) for absolute page addresses. */
export function sitemapXml(urls: string[]): string {
  const escape = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${escape(url)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');
}
