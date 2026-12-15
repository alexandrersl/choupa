import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PoolData } from '../core/model.ts';
import { computeStandings } from '../core/standings.ts';
import { parseArchiveMenu, pendingArchives } from './archives.ts';
import { compareWithSite } from './compare.ts';
import { parsePoolPage } from './parse-pool.ts';
import { SOURCE_URL, formatDataFile, poolFilePath, politeFetcher } from './scrape.ts';
import { instantToParisIso } from './text.ts';

// Collects the archived seasons missing from data/: `npm run scrape:archives`. Add `-- --report` to only print
// the report, `-- --force` to collect again the seasons already in data/ (see pendingArchives).
const dataDir = fileURLToPath(new URL('../data/', import.meta.url));
const reportOnly = process.argv.includes('--report');
const force = process.argv.includes('--force') || reportOnly;
const fetchPage = politeFetcher({ minIntervalMs: 1_500 });
const fetchedAt = instantToParisIso(new Date());

const listed = parseArchiveMenu(await fetchPage(SOURCE_URL), SOURCE_URL);
console.log(`${listed.length} poules archivées, saisons ${listed[0]!.season} à ${listed.at(-1)!.season}.`);
const seasonsInData = new Set((await readdir(dataDir)).filter((name) => /^\d{4}$/.test(name)).map(Number));
const archives = pendingArchives(listed, seasonsInData, force);
if (archives.length < listed.length) {
  console.log(`${listed.length - archives.length} poules ignorées : leur saison est déjà dans data/ (--force pour les reprendre).`);
}

const pools: PoolData[] = [];
const failures: string[] = [];
const report: string[] = [];
for (const archive of archives) {
  const where = `${archive.season} poule ${archive.number}`;
  try {
    const { data, siteStandings, warnings: pageWarnings } = parsePoolPage(await fetchPage(archive.url), fetchedAt);
    if (data.season !== archive.season) throw new Error(`la page affiche la saison ${data.season}`);
    const { differences, warnings } = compareWithSite(computeStandings(data), siteStandings);
    report.push(...differences.map((d) => `${where} (${data.pool}) : ${d}`), ...[...pageWarnings, ...warnings].map((w) => `${where} (${data.pool}), ${w}`));
    pools.push(data);
    console.log(`${where} : poule ${data.pool}, ${data.teams.length} équipes, ${data.matches.length} matchs, ${differences.length} écart(s)`);
  } catch (error) {
    failures.push(`${where} (${archive.url}) : ${error instanceof Error ? error.message : String(error)}`);
    console.log(`${where} : ÉCHEC`);
  }
}

console.log(`\nÉcarts avec les classements du site (${report.length}) :\n${report.map((r) => `- ${r}`).join('\n') || 'aucun'}`);
if (failures.length > 0) {
  console.error(`\nPages illisibles (${failures.length}), aucun fichier écrit :\n${failures.map((f) => `- ${f}`).join('\n')}`);
  process.exitCode = 1;
} else if (!reportOnly) {
  for (const data of pools) {
    const path = poolFilePath(dataDir, data);
    await mkdir(join(path, '..'), { recursive: true });
    await writeFile(path, formatDataFile(data), 'utf8');
  }
  console.log(`\n${pools.length} fichiers écrits dans data/.`);
}
