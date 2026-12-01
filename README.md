# wojtek.cloud

Personal blog + CV of Wojciech Żydecki. Astro static site, deployed to GitHub Pages
from the public repo `FliesWithWind/wojtek.cloud` (a project site), custom domain `wojtek.cloud`.
Work happens in the private repo `FliesWithWind/wojtek-cloud`; the public repo gets a fresh commit per release.
Replaces the old Ghost blog; old URLs (`/serverless-at-sea/`, `/about/`, `/rss/`, …) keep working,
and removed ones (`/coming-soon/`, `/tag/news/`, `/author/wojtek/`) redirect.

```sh
npm ci
npx playwright install chromium   # once; renders /cv.pdf and runs the tests
npm run dev                       # http://localhost:4321
npm run build && npm test         # dist/ + link check, RSS, PDF, CV, photo and post schemas
npm run mockups                   # screenshots into ../wojtek-mockups/final/ (outside the repo)
```

## Edit posts

One folder per post: `src/content/posts/<slug>/index.md` (or `.mdx`), images next to it.
The folder name is the URL: `src/content/posts/my-post/` → `/my-post/`.

```md
---
title: "My post"
date: 2026-11-11
excerpt: "One or two sentences for the list, RSS and social cards."
tags: ["AWS"]
feature: "./cover.jpg"        # optional cover image, relative to the post folder
featureAlt: "What the cover shows"   # required when there is a cover
originalUrl: "https://www.linkedin.com/posts/..."  # optional: shows "Originally posted on LinkedIn"
draft: true                   # optional, hidden from the build
---

Text, `code`, ![alt text](./diagram.png) …
```

Pages (like `/about/`) work the same way under `src/content/pages/`.

## Edit the CV

Everything is in `src/data/cv.ts`. Any value starting with `TODO` shows as a marked
placeholder in `npm run dev` only; the public build (and `/cv.pdf`) leaves it out, together with
any entry or section it would leave empty. Replace them from the LinkedIn export and they appear.
The same goes for `TODO` values in `src/data/photos.ts` (e.g. an event name).
Dates are `YYYY-MM`, `YYYY-MM-DD` or `present`. A bad entry fails the build and `npm test`.

## Add photos

1. Put the file in `src/assets/photos/` (lower-case name, e.g. `harbour-sunrise.jpg`). Export at
   2000 px on the long side or more; the build makes the smaller sizes.
2. Add an entry to `src/data/photos.ts`: `file`, `alt` (what it shows), `caption`, optional
   `credit`, `location`, `date` (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`), and `roles`.
3. `roles: ['gallery']` puts it in the "From the deck" strip on the home page. `hero` (one photo),
   `sea` (two photos) and `contact` (one photo) move a photo into those slots.

A missing file, a missing alt text or a wrong role count fails the build and `npm test`.

Phone photos carry EXIF and GPS. Strip them before adding (`npm test` fails on any that slip through):

```sh
magick ~/Downloads/PXL_….jpg -auto-orient -strip -resize 2400x2400\> -quality 86 src/assets/photos/new-name.jpg
```

The hero loop (`public/media/`, muted, no audio, under 2 MB for both files) was encoded like this:

```sh
ffmpeg -i in.mp4 -map 0:v:0 -an -map_metadata -1 -vf "scale=540:-2,fps=24" -c:v libsvtav1 -preset 4 -crf 50 out.av1.webm
ffmpeg -i in.mp4 -map 0:v:0 -an -map_metadata -1 -vf "scale=540:-2,fps=24" -c:v libx264 -preset veryslow -crf 33 -movflags +faststart out.mp4
```

Its still (`src/assets/photos/heeling-deck.jpg`, the first frame) is the hero image and is what
visitors see with reduced motion, Save-Data or no JavaScript; the loop pauses off screen and has a
pause button. The default social card is `src/assets/og-default.jpg` (1200x630).

## Design

Night Watch: a warm-black room (a pale stone one in light mode) where the ship's photographs are
the only lit things. TikTok Sans in its wide cut for display, Newsreader for reading, one brass accent.
The home page opens on the deck loop as a full-height frame beside the name; the "On watch" board shows
which watch has the deck right now, by Warsaw time, on a 24-hour strip; "From the deck" scrolls by touch,
the previous/next buttons or the arrow keys.
Tokens (colours, the type scale `--step-*`, spacing `--space-*`) are at the top of `src/styles/theme.css`;
structure and reading styles are in `src/styles/base.css`.

The two faces are self-hosted subsets cut to this site's characters and axis ranges (`src/assets/fonts/`,
declared in `src/styles/fonts.css`). After adding a weight, width or a script outside Latin and Polish, re-cut them
(needs Python with `fonttools` and `brotli`); `npm test` fails if a page shows a character the subsets miss:

```sh
python3 scripts/subset-fonts.py
```

Screenshots live outside the repo, in `../wojtek-mockups/` (`round2/` the three candidates,
`final/` this design).

## Deploy

Push to `main`: `.github/workflows/pages.yml` builds, tests and deploys to Pages.
Pull requests only build and test.

**First push: a fresh single commit.** Earlier local commits carried about 70 MB of design
screenshots. So they never reach GitHub, publish from a new orphan branch holding only
the current tree:

```sh
git checkout --orphan publish && git commit -m "wojtek.cloud" && git branch -M publish main
git push -u origin main
```

(`git branch -M` replaces the local `main`, and with it the old history; keep a copy of the repo
first if you want that history.)

## Go-live checklist

1. Create the public repo `FliesWithWind/wojtek.cloud` (empty) and push the fresh single commit
   to its `main` (see above).
2. Repo → Settings → Pages → Source: **GitHub Actions**. Wait for the first deploy to go green.
3. Settings → Pages → Custom domain: `wojtek.cloud` (matches `public/CNAME`).
   Optionally verify the domain under the account's Settings → Pages first.
4. `wojtek.cloud` is a project site, so the other project sites (`flieswithwind.github.io/inkterface-screens/`)
   are not affected. This repo still must never contain an `inkterface-screens/` path (a test enforces it).
5. Cloudflare SSL/TLS mode: **Full** (not Flexible, which loops; not Strict until the cert exists).
6. Move DNS for `wojtek.cloud` to GitHub Pages: apex `A` 185.199.108.153, .109.153, .110.153, .111.153
   (and `AAAA` 2606:50c0:8000::153 … 8003::153), `www` CNAME `flieswithwind.github.io`.
   Keep them **DNS-only (grey cloud)** until GitHub issues the certificate, then proxy again if wanted.
7. Wait for the certificate, then tick **Enforce HTTPS** in Settings → Pages.
8. Verify `/`, the 2 post URLs, `/about/`, `/rss/`, `/cv/`, `/cv.pdf` and the `/coming-soon/`
   redirect on `https://wojtek.cloud`.
9. Optional: Cloudflare redirect rule `/rss/` → `/rss.xml` (301). Pages serves `/rss/` as `text/html`;
   feed readers accept it, but the redirect is cleaner.
10. Keep the Ghost server running until everything above is verified, then shut it down.
