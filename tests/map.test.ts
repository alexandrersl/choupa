import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clubTowns, type GeoData } from '../site/lib/map.ts';
import { precisionNote, type PlacesFile } from '../site/lib/places.ts';
import { buildSeason, clubsOf } from '../site/lib/views.ts';
import { buildClubs, parseClubsPage, parsePlansPage } from '../scraper/parse-clubs.ts';
import { CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';

const geo: GeoData = JSON.parse(readFileSync(new URL('../site/lib/indre-et-loire.json', import.meta.url), 'utf8'));
const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const clubsData = buildClubs(pools, parseClubsPage(readFixture('clubs.html')), parsePlansPage(readFixture('plans.html')), CAPTURED_AT).data;
const clubs = clubsOf(buildSeason(pools, clubsData));
const { markers, missing } = clubTowns(clubs, geo);
const marker = (town: string) => markers.find((m) => m.town === town)!;

describe('map of the clubs', () => {
  it('finds every town of the clubs among the communes of Indre-et-Loire, one marker per town', () => {
    expect(missing).toEqual([]);
    expect(markers.map((m) => m.town).sort()).toEqual([...new Set(clubs.map((c) => c.town))].sort());
    expect(markers.flatMap((m) => m.clubs)).toHaveLength(clubs.length);
  });

  it('places a town at the centre of its commune, even when the source site spells it differently', () => {
    expect(marker('Tours')).toMatchObject({ lat: 47.3943, lon: 0.6949 });
    const oe = markers.find((m) => m.anchor === 'notre-dame-d-oe')!;
    expect(geo.towns.find((t) => t.name === 'Notre-Dame-d\'Oé')).toMatchObject({ lat: oe.lat, lon: oe.lon });
  });

  it('keeps every marker inside the outline of the département', () => {
    const lats = geo.outline.map(([, lat]) => lat);
    const lons = geo.outline.map(([lon]) => lon);
    for (const m of markers) {
      expect(m.lat).toBeGreaterThan(Math.min(...lats));
      expect(m.lat).toBeLessThan(Math.max(...lats));
      expect(m.lon).toBeGreaterThan(Math.min(...lons));
      expect(m.lon).toBeLessThan(Math.max(...lons));
    }
  });

  it('lists the clubs of a town with their ids, for the links of the popup', () => {
    expect(marker('Saint-Cyr-sur-Loire').clubs.map((c) => c.id).sort()).toEqual(['gazelec', 'rs-saint-cyr']);
  });

  it('leaves out a club whose town is not a commune of the département', () => {
    const result = clubTowns([...clubs, { id: 'x', name: 'X', fullName: null, town: 'Orléans', teams: [] }], geo);
    expect(result.missing).toEqual(['Orléans']);
  });
});

describe('position of the halls', () => {
  const file: PlacesFile = JSON.parse(readFileSync(new URL('../site/lib/gymnases.json', import.meta.url), 'utf8'));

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
