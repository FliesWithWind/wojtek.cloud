// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://wojtek.cloud',
  output: 'static',
  trailingSlash: 'always', // Ghost URLs end in "/" — keep them identical.
  build: { format: 'directory' },
  integrations: [mdx(), sitemap({ filter: (page) => !page.includes('/author/') })],
  // Old Ghost URLs that have no page of their own any more.
  // Pages has no server redirects: Astro writes each as a static page with meta refresh + canonical.
  redirects: {
    '/author/wojtek/': '/about/',
    '/coming-soon/': '/', // post removed on the owner's request
    '/tag/news/': '/', // its only post was "Coming soon"
  },
  // Markdown images get srcset/sizes so phones do not download 2000px originals.
  image: { layout: 'constrained' },
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false, // colours come from CSS light-dark(), see global.css
    },
  },
});
