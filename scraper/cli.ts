import { fileURLToPath } from 'node:url';
import { politeFetcher, scrapeCurrentSeason, writePools } from './scrape.ts';
import { instantToParisIso } from './text.ts';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));

try {
  const fetchPage = politeFetcher({ minIntervalMs: 1_500 });
  const pools = await scrapeCurrentSeason(fetchPage, instantToParisIso(new Date()));
  const written = await writePools(dataDir, pools);
  for (const data of pools) {
    console.log(`Poule ${data.pool} ${data.season} : ${data.teams.length} équipes, ${data.matches.length} matchs, classement identique au site.`);
  }
  console.log(written.length === 0 ? 'Aucun changement dans data/.' : `Fichiers mis à jour :\n  ${written.join('\n  ')}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
