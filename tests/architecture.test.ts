import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) return sourceFiles(path);
    return /\.(ts|astro)$/.test(name) ? [path] : [];
  });
}

// CLAUDE.md: replacing scraper/ must never touch the site.
describe('boundary between the collector and the site', () => {
  it.each([...sourceFiles('core'), ...sourceFiles('site')])('%s does not import from scraper/', (path) => {
    expect(readFileSync(join(ROOT, path), 'utf8')).not.toMatch(/from\s+['"][^'"]*scraper\//);
  });
});
