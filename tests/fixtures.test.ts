import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const fixturesDir = fileURLToPath(new URL('./fixtures/', import.meta.url));
const read = (name: string): string => readFileSync(fixturesDir + name, 'utf8');
const count = (html: string, needle: string): number => html.split(needle).length - 1;

const currentPools = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => `poule-${letter}.html`);
const laterPools = ['poule-f-2026-11-30.html'];
const archivePools = ['archive-2009-poule-a.html', 'archive-2025-poule-e.html'];
const otherPages = ['home.html', 'clubs.html', 'plans.html', 'rules.html'];
const allPages = [...currentPools, ...laterPools, ...archivePools, ...otherPages].sort();

const tabsOnEveryPoolPage = ['tabs-cla', 'tabs-infos', 'tabs-calendrier', 'tabs-scores', 'tabs-sta'];
const tabsOnCurrentSeasonOnly = ['tabs-pro', 'tabs-recap', 'tabs-nex', 'tabs-rep', 'tabs-man'];

const AUTHOR_PLACEHOLDER = '[auteur masqué]';

describe('reference copies of the source site', () => {
  it('are exactly the pages listed in the fixtures README', () => {
    const onDisk = readdirSync(fixturesDir).filter((name) => name.endsWith('.html')).sort();
    expect(onDisk).toEqual(allPages);

    const readme = read('README.md');
    for (const name of allPages) {
      expect(readme, `${name} is missing from tests/fixtures/README.md`).toContain(`\`${name}\``);
    }
  });

  // The repository is public: a fresh capture must be masked before it is committed
  // (rules in tests/fixtures/README.md).
  it.each(allPages)('%s holds no personal data', (name) => {
    const html = read(name);

    expect(html.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi) ?? []).toEqual([]);
    expect(html.match(/(?<![\d.])(?:\+33\s?|0)[1-9](?:[ .-]?\d{2}){4}(?!\d)/g) ?? []).toEqual([]);

    const bylines = [...html.matchAll(/rel="author"[^>]*>([^<]*)</g)].map((m) => m[1]);
    const jsonLdPersons = [...html.matchAll(/"@type"\s*:\s*"Person"\s*,\s*"name"\s*:\s*"([^"]*)"/g)].map((m) => m[1]);
    expect(new Set([...bylines, ...jsonLdPersons, AUTHOR_PLACEHOLDER])).toEqual(new Set([AUTHOR_PLACEHOLDER]));
    expect(html).not.toMatch(/[?&;]author=\d/);
  });

  it.each([...currentPools, ...laterPools, ...archivePools])('%s has the pool page structure described in docs/source-structure.md', (name) => {
    const html = read(name);

    expect(count(html, '<table id="classement">')).toBe(1);
    for (const tab of tabsOnEveryPoolPage) {
      expect(count(html, `<div id="${tab}">`), tab).toBe(1);
    }

    const calendarRounds = count(html, '<div id="sstabs-cal-J');
    const resultRounds = count(html, '<div id="sstabs-sco-J');
    expect(calendarRounds).toBeGreaterThan(0);
    expect(resultRounds).toBe(calendarRounds);
  });

  it.each([...currentPools, ...laterPools])('%s has the tabs that only exist for the current season', (name) => {
    const html = read(name);
    for (const tab of tabsOnCurrentSeasonOnly) {
      expect(count(html, `<div id="${tab}">`), tab).toBe(1);
    }
  });

  it.each(archivePools)('%s has none of the current-season tabs', (name) => {
    const html = read(name);
    for (const tab of tabsOnCurrentSeasonOnly) {
      expect(count(html, `id="${tab}"`), tab).toBe(0);
    }
  });
});
