import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { entrySchema } from './content/schema.ts';

// One folder per entry: src/content/posts/<slug>/index.md(x) + its images.
// The folder name is the URL slug (/<slug>/), same as on the old Ghost blog.
const slugFromFolder = ({ entry }: { entry: string }) => entry.split('/')[0];
const schema = ({ image }: { image: Parameters<typeof entrySchema>[0] }) => entrySchema(image);

export const collections = {
  posts: defineCollection({
    loader: glob({ pattern: '*/index.{md,mdx}', base: './src/content/posts', generateId: slugFromFolder }),
    schema,
  }),
  pages: defineCollection({
    loader: glob({ pattern: '*/index.{md,mdx}', base: './src/content/pages', generateId: slugFromFolder }),
    schema,
  }),
};
