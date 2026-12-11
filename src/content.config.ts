import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One Markdown file per project in src/content/projects/.
// status: planned shows the topic and its plan; in-progress and done show the write-up.
// draft: true hides a project from the site completely.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number(),
    date: z.string(), // e.g. "December 2026"
    stack: z.array(z.string()),
    repo: z.string().url().optional(),
    status: z.enum(['planned', 'in-progress', 'done']).default('done'),
    plan: z.array(z.string()).default([]), // what the project will show, for planned ones
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

export const collections = { projects };
