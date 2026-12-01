// Post-build: render dist/cv/index.html with the print stylesheet into dist/cv.pdf (A4).
import fs from 'node:fs';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const DIR = process.argv[2] ?? 'dist'; // a built site directory (mockups pass their per-design builds)
const srv = await serve(DIR);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(`${srv.url}/cv/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true });
  fs.writeFileSync(`${DIR}/cv.pdf`, pdf);
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log(`cv.pdf: ${pdf.length} bytes, ${pages} page(s)`);
  if (pages > 2) throw new Error(`cv.pdf is ${pages} pages; the CV must fit on two A4 pages`);
} finally {
  await browser.close();
  srv.close();
}
