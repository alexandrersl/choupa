import ICAL from 'ical.js';
import { describe, expect, it } from 'vitest';
import type { Match } from '../core/model.ts';
import { buildVenues, parseVenues } from '../scraper/parse-clubs.ts';
import { matchCalendar, teamCalendar, type TeamCalendarInput } from '../site/lib/ics.ts';
import { addEventLinks, calendarLinks, directionsLinks } from '../site/lib/links.ts';
import { matchEvent } from '../site/lib/ics.ts';
import { CAPTURED_AT, parseFixture, readFixture } from './helpers.ts';

const pool = parseFixture('poule-e.html').data;
const venues = buildVenues([pool], parseVenues(readFixture('plans.html')), CAPTURED_AT).data.venues;
const team = pool.teams.find((t) => t.id === 'rs-saint-cyr-4')!;
const input: TeamCalendarInput = {
  team,
  pool: 'E',
  season: 2026,
  matches: pool.matches.filter((m) => m.home === team.id || m.away === team.id),
  teams: new Map(pool.teams.map((t) => [t.id, t])),
  venues: new Map(venues.map((v) => [v.id, v])),
  fetchedAt: CAPTURED_AT,
  matchUrl: (id) => `https://alexandrersl.github.io/choupa/matchs/${id}/`,
};
const ics = teamCalendar(input);

function parse(text: string) {
  const calendar = new ICAL.Component(ICAL.parse(text));
  for (const zone of calendar.getAllSubcomponents('vtimezone')) {
    ICAL.TimezoneService.register(new ICAL.Timezone(zone));
  }
  return calendar.getAllSubcomponents('vevent').map((vevent) => new ICAL.Event(vevent));
}
const events = parse(ics);
const event = (id: string) => events.find((e) => e.uid === `${id}@volley37`)!;

describe('team calendar (.ics)', () => {
  it('is a valid iCalendar file with one event per match of the team', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(events).toHaveLength(22);
    expect(new Set(events.map((e) => e.uid)).size).toBe(22);
  });

  it('keeps every line within 75 octets and uses CRLF line breaks', () => {
    const lines = ics.split('\r\n');
    expect(lines.every((line) => Buffer.byteLength(line, 'utf8') <= 75)).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('places matches at the right time in Paris, for two hours, at the hall', () => {
    const first = event('2026-E-A1-eso-4-rs-saint-cyr-4');
    expect(first.summary).toBe('ESO 4 - RS Saint-Cyr 4 (3-1)');
    expect(first.startDate.toJSDate().toISOString()).toBe(new Date('2026-11-04T20:30:00+01:00').toISOString());
    expect(first.endDate.toJSDate().toISOString()).toBe(new Date('2026-11-04T22:30:00+01:00').toISOString());
    expect(first.location).toBe("Gymnases M. Kobzik et S.Barc, Notre Dame d'Oé");
    expect(first.description).toContain('Résultat : 3-1 (25-20, 26-24, 19-25, 25-18).');

    const spring = events.find((e) => e.startDate.toJSDate() > new Date('2027-04-01'))!;
    const match = input.matches.find((m) => `${m.id}@volley37` === spring.uid)!;
    expect(spring.startDate.toJSDate().toISOString()).toBe(new Date(match.date).toISOString());
    expect(match.date).toMatch(/\+02:00$/);
  });

  it('moves a rescheduled match and cancels a postponed one without a date, under the same UID', () => {
    const moved = event('2026-E-A9-rs-saint-cyr-4-us-chambray-1');
    expect(moved.startDate.toJSDate().toISOString()).toBe(new Date('2027-02-15T20:45:00+01:00').toISOString());
    expect(moved.component.getFirstPropertyValue('status')).toBe('CONFIRMED');

    const waiting: Match = { ...input.matches.find((m) => m.id === '2026-E-A9-rs-saint-cyr-4-us-chambray-1')!, postponed: { rescheduled: false, requestedBy: 'rs-saint-cyr-4' } };
    const updated = parse(teamCalendar({ ...input, matches: input.matches.map((m) => (m.id === waiting.id ? waiting : m)) }));
    const cancelled = updated.find((e) => e.uid === `${waiting.id}@volley37`)!;
    expect(cancelled.component.getFirstPropertyValue('status')).toBe('CANCELLED');
    expect(cancelled.summary).toMatch(/^Reporté : /);
  });

  it('escapes commas and semicolons in text values', () => {
    const odd = { ...team, name: 'Équipe; test, 4' };
    const text = teamCalendar({ ...input, team: odd, teams: new Map([...input.teams, [team.id, odd]]) });
    expect(text).toContain('X-WR-CALNAME:Équipe\\; test\\, 4 (volley)');
    expect(parse(text).find((e) => e.uid === '2026-E-A1-eso-4-rs-saint-cyr-4@volley37')?.summary).toBe('ESO 4 - Équipe; test, 4 (3-1)');
  });
});

describe('links', () => {
  it('builds subscription links for Apple, Google and Outlook from the file address', () => {
    const links = calendarLinks('https://alexandrersl.github.io/choupa/calendriers/rs-saint-cyr-4.ics', 'RS Saint-Cyr 4');
    expect(links.apple).toBe('webcal://alexandrersl.github.io/choupa/calendriers/rs-saint-cyr-4.ics');
    expect(links.google).toBe(
      'https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Falexandrersl.github.io%2Fchoupa%2Fcalendriers%2Frs-saint-cyr-4.ics',
    );
    expect(links.outlook).toContain('url=https%3A%2F%2Falexandrersl.github.io%2Fchoupa%2Fcalendriers%2Frs-saint-cyr-4.ics');
  });

  it('offers directions to a hall in Google Maps, Waze, Apple Plans and, on Android, any maps app', () => {
    const links = directionsLinks({ name: 'Gymnase Louis Stanichit', town: 'Saint-Cyr-sur-Loire' });
    const place = 'Gymnase%20Louis%20Stanichit%2C%20Saint-Cyr-sur-Loire';
    expect(links.map((l) => [l.label, l.url, l.androidOnly])).toEqual([
      ['Google Maps', `https://www.google.com/maps/dir/?api=1&destination=${place}`, false],
      ['Waze', `https://waze.com/ul?q=${place}&navigate=yes`, false],
      ['Plans (Apple)', `https://maps.apple.com/?daddr=${place}&dirflg=d`, false],
      ['Autre application', `geo:0,0?q=${place}`, true],
    ]);
  });
});

describe('one match', () => {
  const match = input.matches.find((m) => m.id === '2026-E-A9-rs-saint-cyr-4-us-chambray-1')!;

  it('has a one-event calendar file with the same UID as the team calendars', () => {
    const [only, ...rest] = parse(matchCalendar(match, input, CAPTURED_AT));
    expect(rest).toEqual([]);
    expect(only!.uid).toBe(`${match.id}@volley37`);
    expect(only!.summary).toBe('RS Saint-Cyr 4 - US Chambray 1');
    expect(only!.startDate.toJSDate().toISOString()).toBe(new Date('2027-02-15T20:45:00+01:00').toISOString());
    expect(only!.component.getFirstPropertyValue('url')).toBe(`https://alexandrersl.github.io/choupa/matchs/${match.id}/`);
  });

  it('links to the Google Calendar and Outlook "new event" forms, two hours from the meeting time', () => {
    const links = addEventLinks(matchEvent(match, input));
    const google = new URL(links.google);
    expect(google.origin + google.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(google.searchParams.get('action')).toBe('TEMPLATE');
    expect(google.searchParams.get('text')).toBe('RS Saint-Cyr 4 - US Chambray 1');
    expect(google.searchParams.get('dates')).toBe('20270215T194500Z/20270215T214500Z');
    expect(google.searchParams.get('location')).toBe('Gymnase Louis Stanichit, Saint-Cyr-sur-Loire');
    const outlook = new URL(links.outlook);
    expect(outlook.searchParams.get('startdt')).toBe('2027-02-15T19:45:00.000Z');
    expect(outlook.searchParams.get('enddt')).toBe('2027-02-15T21:45:00.000Z');
    expect(outlook.searchParams.get('subject')).toBe('RS Saint-Cyr 4 - US Chambray 1');
  });
});
