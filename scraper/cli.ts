import { fileURLToPath } from 'node:url';
import { politeFetcher, previousPools, scrapeCurrentSeason, vanishedMatches, writeSeason } from './scrape.ts';
import { instantToParisIso } from './text.ts';

const dataDir = fileURLToPath(new URL('../data/', import.meta.url));

try {
  const fetchPage = politeFetcher({ minIntervalMs: 1_500 });
  const season = await scrapeCurrentSeason(fetchPage, instantToParisIso(new Date()));
  const previous = await previousPools(dataDir, season.pools);
  const vanished = season.pools.flatMap((data, i) => vanishedMatches(previous[i] ?? null, data) ?? []);
  const written = await writeSeason(dataDir, season);
  for (const data of season.pools) {
    console.log(`Poule ${data.pool} ${data.season} : ${data.teams.length} équipes, ${data.matches.length} matchs, classement identique au site.`);
  }
  const placed = season.clubs.clubs.filter((club) => club.town !== null).length;
  console.log(`Clubs : ${season.clubs.clubs.length}, dont ${placed} rattachés à une commune.`);
  console.log(`Gymnases : ${season.venues.venues.length}.`);
  for (const warning of [...vanished, ...season.warnings]) console.warn(`Attention : ${warning}`);
  console.log(written.length === 0 ? 'Aucun changement dans data/.' : `Fichiers mis à jour :\n  ${written.join('\n  ')}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
