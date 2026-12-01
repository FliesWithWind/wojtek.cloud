// Cut the two hero crops from the at-the-helm photograph by the explicit boxes in src/lib/hero-crops.ts.
//   node scripts/crop-hero.mjs        (re-run after changing a box; commit the output)
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SOURCE, CROPS } from '../src/lib/hero-crops.ts';

for (const { out, left, top, width, height } of Object.values(CROPS)) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  // sharp drops EXIF/XMP by default, which tests/media.test.mjs requires.
  await sharp(SOURCE.file).extract({ left, top, width, height }).jpeg({ quality: 88 }).toFile(out);
  console.log(`${out}: ${width}x${height} from (${left}, ${top})`);
}
