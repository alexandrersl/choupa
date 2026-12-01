import { readFileSync } from 'node:fs';
import { slugify } from '../core/slug.ts';
import { describe, expect, it } from 'vitest';
import { clubMaps, placeLabels, TOURS_AREA, type GeoData, type MapView } from '../site/lib/map.ts';
import { buildSeason, clubsOf } from '../site/lib/views.ts';
import { buildClubs, parseClubsPage, parsePlansPage } from '../scraper/parse-clubs.ts';
import { CAPTURED_AT, CURRENT_POOL_FIXTURES, parseFixture, readFixture } from './helpers.ts';

const geo: GeoData = JSON.parse(readFileSync(new URL('../site/lib/indre-et-loire.json', import.meta.url), 'utf8'));
const pools = CURRENT_POOL_FIXTURES.map((name) => parseFixture(name).data);
const clubsData = buildClubs(pools, parseClubsPage(readFixture('clubs.html')), parsePlansPage(readFixture('plans.html')), CAPTURED_AT).data;
const clubs = clubsOf(buildSeason(pools, clubsData));
const maps = clubMaps(clubs, geo);
const all = [...maps.overview.markers, ...maps.zoom.markers];
const marker = (town: string) => all.find((m) => m.town === town)!;

describe('map of the clubs', () => {
  it('finds every town of the clubs among the communes of Indre-et-Loire', () => {
    expect(maps.missing).toEqual([]);
    const towns = new Set(clubs.map((c) => c.town));
    expect(all.map((m) => m.town).sort()).toEqual([...towns].sort());
  });

  it('shows the communes around Tours on the zoomed map and as plain dots on the overview', () => {
    expect(maps.zoom.markers.map((m) => m.town)).toEqual(expect.arrayContaining(['Tours', 'Saint-Cyr-sur-Loire', 'Joué-lès-Tours']));
    expect(maps.overview.markers.map((m) => m.town)).not.toContain('Tours');
    expect(maps.overview.dots).toHaveLength(maps.zoom.markers.length);
    for (const m of maps.zoom.markers) {
      const c = geo.towns.find((t) => slugify(t.name) === slugify(m.town))!;
      expect([c.lon >= TOURS_AREA.west && c.lon <= TOURS_AREA.east, c.lat >= TOURS_AREA.south && c.lat <= TOURS_AREA.north]).toEqual([true, true]);
    }
  });

  it('keeps north up and east right', () => {
    expect(marker('Château-Renault').y).toBeLessThan(marker('Loches').y);
    expect(marker('Amboise').x).toBeGreaterThan(marker('Avoine').x);
    expect(marker('Saint-Cyr-sur-Loire').y).toBeLessThan(marker('Joué-lès-Tours').y);
  });

  it.each([
    ['overview', maps.overview],
    ['zoom', maps.zoom],
  ] as [string, MapView][])('draws every marker of the %s inside the map', (_, map) => {
    for (const m of map.markers) {
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThanOrEqual(map.width);
      expect(m.y).toBeGreaterThanOrEqual(0);
      expect(m.y).toBeLessThanOrEqual(map.height);
    }
  });

  it('links each commune to its section of the list of clubs and names its clubs', () => {
    expect(marker('Tours').anchor).toBe('tours');
    expect(marker('Saint-Cyr-sur-Loire').clubs.sort()).toEqual(['Gazélec', 'RS Saint-Cyr']);
  });

  it('leaves out a club whose town is not a commune of the département', () => {
    const lost = clubMaps([...clubs, { id: 'x', name: 'X', fullName: null, town: 'Orléans', teams: [] }], geo);
    expect(lost.missing).toEqual(['Orléans']);
  });
});

describe('labels of the map', () => {
  const size = { width: 200, height: 100 };

  it('puts a label on the right, or on the left when the right edge is too close', () => {
    const [right, left] = placeLabels(
      [
        { name: 'Tours', x: 20, y: 20 },
        { name: 'Amboise', x: 190, y: 80 },
      ],
      size,
      5,
    );
    expect(right).toMatchObject({ anchor: 'start' });
    expect(left).toMatchObject({ anchor: 'end' });
  });

  it('moves a label that would cover a neighbour, and drops it when there is no room at all', () => {
    const labels = placeLabels(
      [
        { name: 'Mettray', x: 60, y: 50 },
        { name: 'Notre-Dame-d’Oé', x: 90, y: 50 },
      ],
      size,
      5,
    );
    expect(labels[0]).not.toMatchObject({ anchor: 'start' });
    expect(placeLabels([{ name: 'Un nom beaucoup trop long pour cette carte', x: 100, y: 50 }], size, 5)).toEqual([null]);
  });
});
