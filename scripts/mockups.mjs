// Render the built site (run `npm run build` first) at 1440 and 390, light and dark, into a folder
// OUTSIDE the repo, so screenshots never land in git.
//   npm run mockups                       -> ../wojtek-mockups/final/
//   npm run mockups -- <out> [path ...]   -> <out>, only those paths
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const [outArg, ...paths] = process.argv.slice(2);
const OUT = path.resolve(outArg ?? '../wojtek-mockups/final');
if (OUT.startsWith(path.resolve('.') + path.sep)) throw new Error(`mockups must be written outside the repo, not ${OUT}`);
const PAGES = paths.length
  ? paths.map((p) => ({ name: p.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home', path: p }))
  : [
      { name: 'home', path: '/' },
      { name: 'post', path: '/serverless-at-sea/' },
      { name: 'cv', path: '/cv/' },
    ];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844, isMobile: true, deviceScaleFactor: 2 },
];

fs.mkdirSync(OUT, { recursive: true });
const srv = await serve('dist');
const browser = await chromium.launch();
try {
  for (const vp of VIEWPORTS) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: scheme, isMobile: !!vp.isMobile, deviceScaleFactor: vp.deviceScaleFactor ?? 1 });
      const page = await ctx.newPage();
      for (const p of PAGES) {
        await page.goto(srv.url + p.path, { waitUntil: 'networkidle' });
        await page.evaluate(async () => {
          document.querySelectorAll('img[loading="lazy"]').forEach((i) => { i.loading = 'eager'; });
          await Promise.all([...document.images].map((i) => i.decode().catch(() => {})));
          await document.fonts.ready;
        });
        // A full-page still has no scroll position: show every entrance in its finished state.
        await page.addStyleTag({ content: '[data-rise]{animation:none!important}' });
        const file = `${OUT}/${p.name}-${vp.name}-${scheme}.png`;
        await page.screenshot({ path: file, fullPage: true });
        console.log(file);
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  srv.close();
}
