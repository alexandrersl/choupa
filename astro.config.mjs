import { writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { sitemapPaths, sitemapXml } from './site/lib/seo.ts';

const SITE = 'https://alexandrersl.github.io';
const BASE = '/choupa';

/** Writes sitemap.xml from the pages of the build, without a dependency. */
const sitemap = {
  name: 'volley37-sitemap',
  hooks: {
    'astro:build:done': ({ pages, dir }) => {
      const urls = sitemapPaths(pages.map((page) => page.pathname)).map((path) => `${SITE}${BASE}/${path}`);
      writeFileSync(new URL('sitemap.xml', dir), sitemapXml(urls));
    },
  },
};

// Published on GitHub Pages under https://alexandrersl.github.io/choupa/
export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  srcDir: './site',
  publicDir: './site/public',
  outDir: './dist',
  build: { concurrency: 4 },
  integrations: [sitemap],
});
