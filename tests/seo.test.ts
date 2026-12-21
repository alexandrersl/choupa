import { describe, expect, it } from 'vitest';
import type { Match, Team } from '../core/model.ts';
import { matchEventData, sitemapPaths, sitemapXml } from '../site/lib/seo.ts';

const home: Team = { id: 'eso-4', name: 'ESO 4', club: 'ESO' };
const away: Team = { id: 'rs-saint-cyr-4', name: 'RS Saint-Cyr 4', club: 'RS Saint-Cyr' };
const match: Match = {
  id: '2026-E-A1-eso-4-rs-saint-cyr-4',
  leg: 'A',
  round: 1,
  date: '2026-11-04T20:30:00+01:00',
  home: 'eso-4',
  away: 'rs-saint-cyr-4',
  venue: 'Gymnase',
  venueId: 1,
  status: 'scheduled',
  sets: [],
  score: null,
  postponed: null,
  forfeit: null,
} as Match;
const data = (m: Match) =>
  matchEventData({
    match: m,
    pool: 'E',
    home,
    away,
    venue: { id: 1, name: 'Gymnase Kobzik', town: 'Tours' },
    place: { id: 1, address: '1 rue X', lat: 47.4, lon: 0.7, precision: 'hall' },
    url: 'https://example.org/m/',
    image: 'https://example.org/m.png',
  });

describe('structured data of a match', () => {
  it('describes the match as a sports event at its hall', () => {
    const event = data(match);
    expect(event['@type']).toBe('SportsEvent');
    expect(event.startDate).toBe('2026-11-04T20:30:00+01:00');
    expect(event.endDate).toBe('2026-11-04T21:30:00.000Z');
    expect(event.eventStatus).toBe('https://schema.org/EventScheduled');
    expect(event.location).toMatchObject({ name: 'Gymnase Kobzik', address: { streetAddress: '1 rue X', addressLocality: 'Tours' } });
  });

  it('marks a postponed match, then a rescheduled one with its previous date', () => {
    expect(data({ ...match, status: 'postponed', postponed: { rescheduled: false, requestedBy: null } }).eventStatus).toBe(
      'https://schema.org/EventPostponed',
    );
    const moved = data({ ...match, postponed: { rescheduled: true, requestedBy: null, originalDate: '2026-10-01T20:30:00+02:00' } } as Match);
    expect(moved.eventStatus).toBe('https://schema.org/EventRescheduled');
    expect(moved.previousStartDate).toBe('2026-10-01T20:30:00+02:00');
  });
});

describe('sitemap', () => {
  it('lists the pages but not the fragments, the week pages and 404', () => {
    expect(
      sitemapPaths(['', 'matchs/', 'matchs/jours/2026-12-07/', 'matchs/semaine/2026-12-07/', 'mon-equipe/eso-4/', 'choisir-equipe/', '404/', 'saisons/2024/matchs/jours/2024-11-04/', 'poules/e/']),
    ).toEqual(['', 'matchs/', 'poules/e/']);
  });

  it('escapes addresses in the XML', () => {
    expect(sitemapXml(['https://example.org/a&b/'])).toContain('<loc>https://example.org/a&amp;b/</loc>');
  });
});
