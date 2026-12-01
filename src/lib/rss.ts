import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { SITE } from '../config';
import { getPosts } from './content';

export async function feed(context: APIContext) {
  const posts = await getPosts();
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site!,
    items: posts.map((p) => ({
      title: p.data.title,
      pubDate: p.data.date,
      description: p.data.excerpt,
      link: `/${p.id}/`,
      categories: p.data.tags,
      author: SITE.author,
    })),
    customData: `<language>${SITE.lang}</language>`,
  });
}
