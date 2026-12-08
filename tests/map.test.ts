import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clubPins } from '../site/lib/map.ts';
import { precisionNote, type PlacesFile, type VenuePlace } from '../site/lib/places.ts';
import { buildSeason } from '../site/lib/views.ts';
import { buildClubs, buildVenues, parseClubsPage, parsePlansPage, parseVenues } from '../scraper/parse-clubs.ts';
import { CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';

const file: PlacesFile = JSON.parse(readFileSync(new URL('../site/lib/gymnases.json', import.meta.url), 'utf8'));
const places = new Map(file.places.map((p) => [p.id, p]));
const placeOf = (id: number): VenuePlace | null => places.get(id) ?? null;
const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const clubsData = buildClubs(pools, parseClubsPage(readFixture('clubs.html')), parsePlansPage(readFixture('plans.html')), CAPTURED_AT).data;
const venuesData = buildVenues(pools, parseVenues(readFixture('plans.html')), CAPTURED_AT).data;
const season = buildSeason(pools, clubsData, venuesData);
const { pins, missing } = clubPins(season, placeOf);
const pin = (club: string) => pins.find((p) => p.club === club)!;

describe('map of the clubs', () => {
  it('places every club of the season, once', () => {
    expect(missing).toEqual([]);
    expect(pins.map((p) => p.club)).toEqual([...new Set(pins.map((p) => p.club))]);
    expect(pins).toHaveLength(new Set([...season.teamById.values()].map(({ team }) => team.club)).size);
  });

  it('places a club at the hall of most of its home matches', () => {
    expect(pin('rs-saint-cyr')).toMatchObject({ hall: 'Gymnase Louis Stanichit', lat: placeOf(22)!.lat, lon: placeOf(22)!.lon });
  });

  it('breaks a tie between two halls for the one in the club\'s town', () => {
    expect(season.clubById.get('useab')?.town).toBe('Avoine');
    expect(pin('useab').venueId).toBe(28);
  });

  it('leaves out a club whose hall has no position yet', () => {
    const result = clubPins(season, (id) => (id === 22 ? null : placeOf(id)));
    expect(result.missing).toEqual(['rs-saint-cyr']);
  });
});

describe('position of the halls', () => {
  it('places every hall inside or near Indre-et-Loire', () => {
    for (const place of file.places) {
      expect(place.lat).toBeGreaterThan(46.6);
      expect(place.lat).toBeLessThan(48);
      expect(place.lon).toBeGreaterThan(0);
      expect(place.lon).toBeLessThan(2.6);
    }
  });

  it('says when the map does not show the hall itself', () => {
    const place = { id: 1, address: null, lat: 47, lon: 0.7, precision: 'hall' as const };
    expect(precisionNote(place)).toBeNull();
    expect(precisionNote({ ...place, precision: 'street' })).toContain('rue');
    expect(precisionNote({ ...place, precision: 'town' })).toContain('commune');
  });
});
