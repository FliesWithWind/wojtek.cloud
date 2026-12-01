// Ghost's feed lived at /rss/. GitHub Pages only serves index.html for a directory,
// so the same XML is written there to keep existing subscriptions working.
// shortcut: served as text/html (feed readers sniff it fine); a Cloudflare 301 /rss/ -> /rss.xml is the clean fix.
import { feed } from '../../lib/rss';
export const GET = feed;
