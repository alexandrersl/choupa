import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsePoolPage, type ParsedPoolPage } from '../scraper/parse-pool.ts';

export const FIXTURES_DIR = fileURLToPath(new URL('./fixtures/', import.meta.url));

/** fetchedAt used for every fixture: the capture time of the pool pages. */
export const CAPTURED_AT = '2026-11-26T17:47:00+01:00';

export const CURRENT_POOL_FIXTURES = ['a', 'b', 'c', 'd', 'e', 'f'].map((letter) => `poule-${letter}.html`);
export const ARCHIVE_POOL_FIXTURES = ['archive-2025-poule-e.html', 'archive-2009-poule-a.html'];

export function readFixture(name: string): string {
  return readFileSync(FIXTURES_DIR + name, 'utf8');
}

export function parseFixture(name: string): ParsedPoolPage {
  return parsePoolPage(readFixture(name), CAPTURED_AT);
}
