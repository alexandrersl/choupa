import type { Match, Team, Venue } from '../../core/model.ts';
import { setScore } from './views.ts';

/** Matches last two hours in the calendars (roadmap, step 3). */
const DURATION_MINUTES = 120;

const VTIMEZONE = [
  'BEGIN:VTIMEZONE',
  'TZID:Europe/Paris',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:+0100',
  'TZOFFSETTO:+0200',
  'TZNAME:CEST',
  'DTSTART:19700329T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:+0200',
  'TZOFFSETTO:+0100',
  'TZNAME:CET',
  'DTSTART:19701025T030000',
  'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

export interface MatchContext {
  pool: string;
  teams: Map<string, Team>;
  venues: Map<number, Venue>;
  /** Absolute address of a match page. */
  matchUrl: (matchId: string) => string;
}

export interface MatchEvent {
  uid: string;
  title: string;
  location: string;
  details: string;
  start: Date;
  end: Date;
  /** Paris wall times, "20261130T204500". */
  startWall: string;
  endWall: string;
  /** Postponed without a new date: the event is cancelled. */
  cancelled: boolean;
  url: string;
}

/** Everything a calendar needs to know about a match, shared by the .ics files and the "add to calendar" links. */
export function matchEvent(match: Match, context: MatchContext): MatchEvent {
  const { pool, teams, venues, matchUrl } = context;
  const home = teams.get(match.home)!;
  const away = teams.get(match.away)!;
  const venue = match.venueId === null ? undefined : venues.get(match.venueId);
  const waitingForDate = match.status === 'postponed' && !match.postponed?.rescheduled;
  const hasResult = match.status === 'validated' || match.status === 'played';
  const [homeSets, awaySets] = setScore(match);
  const title = `${home.name} - ${away.name}${hasResult ? ` (${homeSets}-${awaySets})` : ''}`;
  const url = matchUrl(match.id);
  const start = new Date(match.date);

  const details = [
    `Poule ${pool}, journée ${match.round} ${match.leg === 'A' ? 'aller' : 'retour'}.`,
    hasResult ? `Résultat : ${homeSets}-${awaySets}${match.sets.length ? ` (${match.sets.map(([h, a]) => `${h}-${a}`).join(', ')})` : ''}.` : '',
    match.status === 'played' ? 'Résultat pas encore validé.' : '',
    match.forfeit ? `Forfait de ${match.forfeit === 'home' ? home.name : away.name}.` : '',
    waitingForDate ? 'Match reporté, nouvelle date pas encore fixée.' : '',
    match.status === 'missing' ? 'Résultat non connu.' : '',
    'Heure de rendez-vous : le match commence au plus tard 30 minutes après (article 10 du règlement).',
    `Détails du match : ${url}`,
  ].filter(Boolean);

  return {
    uid: `${match.id}@volley37`,
    title: waitingForDate ? `Reporté : ${title}` : title,
    location: venue ? `${venue.name}, ${venue.town}` : match.venue,
    details: details.join('\n'),
    start,
    end: new Date(start.getTime() + DURATION_MINUTES * 60_000),
    startWall: wallTime(match.date, 0),
    endWall: wallTime(match.date, DURATION_MINUTES),
    cancelled: waitingForDate,
    url,
  };
}

function eventLines(event: MatchEvent, fetchedAt: string): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${utcStamp(fetchedAt)}`,
    `LAST-MODIFIED:${utcStamp(fetchedAt)}`,
    `DTSTART;TZID=Europe/Paris:${event.startWall}`,
    `DTEND;TZID=Europe/Paris:${event.endWall}`,
    `SUMMARY:${text(event.title)}`,
    `LOCATION:${text(event.location)}`,
    `DESCRIPTION:${text(event.details)}`,
    `URL:${event.url}`,
    `STATUS:${event.cancelled ? 'CANCELLED' : 'CONFIRMED'}`,
    'TRANSP:OPAQUE',
    'END:VEVENT',
  ];
}

function calendar(name: string, description: string, events: string[][], subscription: boolean): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Volley UFOLEP-FSGT 37//Calendrier//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${text(name)}`,
    `X-WR-CALDESC:${text(description)}`,
    'X-WR-TIMEZONE:Europe/Paris',
    ...(subscription ? ['REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H'] : []),
    ...VTIMEZONE,
    ...events.flat(),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

export interface TeamCalendarInput extends MatchContext {
  team: Team;
  season: number;
  matches: Match[];
  /** Collection time of the data, used as the stamp of every event. */
  fetchedAt: string;
}

/** Subscription calendar (RFC 5545) with every match of a team. Event UIDs are the match ids, so updates replace events. */
export function teamCalendar(input: TeamCalendarInput): string {
  const { team, pool, season, matches, fetchedAt } = input;
  return calendar(
    `${team.name} (volley)`,
    `Matchs de ${team.name}, poule ${pool}, saison ${season}-${season + 1}. Site non officiel.`,
    [...matches].sort((a, b) => a.date.localeCompare(b.date)).map((match) => eventLines(matchEvent(match, input), fetchedAt)),
    true,
  );
}

/** One-event calendar file, to add a single match to a calendar. Same UID as in the team calendars. */
export function matchCalendar(match: Match, context: MatchContext, fetchedAt: string): string {
  const event = matchEvent(match, context);
  return calendar(event.title, 'Match de volley. Site non officiel.', [eventLines(event, fetchedAt)], false);
}

/** TEXT value escaping (RFC 5545, 3.3.11). */
function text(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 octets are folded, without cutting a UTF-8 character (RFC 5545, 3.1). */
function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char, 'utf8');
    const limit = parts.length === 0 ? 75 : 74;
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** "2026-11-04T20:30:00+01:00" plus some minutes, as the Paris wall time "20261104T203000". */
function wallTime(isoDate: string, plusMinutes: number): string {
  const [date, time] = [isoDate.slice(0, 10), isoDate.slice(11, 16)];
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const wall = new Date(Date.UTC(y, m - 1, d, hh, mm + plusMinutes));
  return (
    `${wall.getUTCFullYear()}${pad(wall.getUTCMonth() + 1)}${pad(wall.getUTCDate())}` +
    `T${pad(wall.getUTCHours())}${pad(wall.getUTCMinutes())}00`
  );
}

/** Any ISO 8601 instant as a UTC stamp "20261127T091106Z". */
function utcStamp(isoDate: string): string {
  return new Date(isoDate).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}
