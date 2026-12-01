// Photographs (and the one video) on the site. To add one: drop the file into src/assets/photos/
// (strip EXIF/GPS first, see the README) and add an entry here.
// Validated by src/data/photos.schema.ts (build fails on a bad entry, see tests/photos.test.ts).
//
//   file          file name in src/assets/photos/
//   alt           what the picture shows, for screen readers (required)
//   caption       the line printed under it (required, never a TODO)
//   credit        photographer, printed as "Photo by …" (only with creditStatus 'credited')
//   creditStatus  'credited' | 'own' | 'assumed-own' (owner's phone, unconfirmed) | 'todo' (photographer unknown)
//   location      where it was taken (optional; a "TODO: …" value shows as a marked placeholder)
//   date          "YYYY", "YYYY-MM" or "YYYY-MM-DD" (optional)
//   video         { webm, mp4 } in public/media/: a muted loop played over this still (optional)
//   roles         where it appears:
//                   'hero'    the home page's first picture (exactly one)
//                   'feature' the wide photograph above "9,850 nautical miles" (exactly one; dark mode)
//                   'feature-light' its daylight counterpart in light mode (optional, at most one)
//                   'hurricane' the Kapitan Głowacki photograph beside the HurricaneOS story (exactly one)
//                   'sea'     the two beside "9,850 nautical miles"
//                   'contact' behind the contact card (exactly one)
//                   'gallery' the "From the deck" strip
//                   'about'   under the About page
//                   'cv-global-storm', 'cv-sailing'  beside those CV entries (screen only, not the PDF)

export const photos = [
  {
    file: 'heeling-deck.jpg',
    alt: 'The deck of a square rigger heeling in big seas, crew in red foul-weather gear, spray over the rail',
    caption: 'Heeling in big seas',
    creditStatus: 'own', // confirmed by the owner
    date: '2026-07',
    video: { webm: 'heeling-deck.av1.webm', mp4: 'heeling-deck.mp4' },
    roles: ['deck-band'],
  },
  {
    file: 'dar-mlodziezy.jpg',
    alt: 'Dar Młodzieży under full sail behind a smaller ketch, a grey sky over the sea',
    caption: 'Dar Młodzieży under full sail',
    creditStatus: 'own', // confirmed by the owner
    date: '2024-07',
    roles: ['feature'],
  },
  {
    file: 'kapitan-glowacki.jpg',
    alt: 'Kapitan Głowacki under sail, June 2026',
    caption: 'Kapitan Głowacki under sail, June 2026',
    creditStatus: 'own', // confirmed by the owner
    roles: ['hurricane'], // the gallery's lead moved here so the photograph is not used twice
  },
  {
    file: 'sails-deck.jpg',
    alt: 'Sails set on STS Fryderyk Chopin, students resting on deck',
    caption: 'Under sail, students off watch on deck',
    creditStatus: 'own', // confirmed by the owner
    location: 'STS Fryderyk Chopin',
    roles: ['sea'],
  },
  {
    file: 'dusk-rigging.jpg',
    alt: 'Crew climbing the rigging of STS Fryderyk Chopin at dusk',
    caption: 'Going aloft at dusk',
    creditStatus: 'own', // confirmed by the owner
    location: 'STS Fryderyk Chopin',
    roles: ['sea'],
  },
  {
    file: 'helm-night.jpg',
    alt: 'The wheel of STS Fryderyk Chopin at night, lit by the bridge instruments',
    caption: 'The helm on a night watch',
    creditStatus: 'own', // confirmed by the owner
    location: 'STS Fryderyk Chopin',
    roles: ['gallery'],
  },
  {
    file: 'tall-ships-races-2024.jpg',
    // TODO(owner): what the trophy was for.
    alt: 'Wojciech holding a trophy on the deck of STS Fryderyk Chopin, under a The Tall Ships Races 2024 banner',
    caption: 'The Tall Ships Races 2024, STS Fryderyk Chopin',
    creditStatus: 'own', // confirmed by the owner
    date: '2024-07',
    roles: ['gallery', 'cv-sailing'],
  },
  {
    file: 'aws-startups-stand.jpg',
    alt: 'Wojciech in front of a sponsor wall with the Global Storm logo, beside an AWS Startups sign',
    caption: 'Global Storm at an AWS Startups stand',
    creditStatus: 'own', // confirmed by the owner
    location: 'AWS Summit 2025', // confirmed by the owner
    date: '2025-05',
    roles: ['contact', 'cv-global-storm'],
  },
  {
    file: 'talk.jpg',
    alt: 'Wojciech presenting Serverless at Sea at AWS Community Day',
    caption: 'Presenting Serverless at Sea',
    creditStatus: 'todo',
    location: 'AWS Community Day, Warsaw',
    date: '2023',
    roles: ['gallery'],
  },
  {
    file: 'at-the-helm.jpg',
    alt: 'Wojciech at the wheel of a sailing ship at sea',
    caption: 'At the wheel',
    credit: 'Anna Samuła',
    creditStatus: 'credited',
    date: '2022-08', // from the photographer's file name
    roles: ['hero', 'about'], // the hero frame uses crops of this photograph (src/lib/hero-crops.ts); About shows it again by the owner's choice (Dec 2026), not the gallery
  },
];
