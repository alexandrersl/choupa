import { defineConfig } from 'astro/config';

// Published on GitHub Pages under https://alexandrersl.github.io/choupa/
export default defineConfig({
  site: 'https://alexandrersl.github.io',
  base: '/choupa',
  trailingSlash: 'always',
  srcDir: './site',
  publicDir: './site/public',
  outDir: './dist',
  build: { concurrency: 4 },
});
