// =========================================================
// Astro content collections — schema
// =========================================================
// Each .md file under src/content/<collection>/ becomes a
// type-safe entry. Edit content here without touching layout.
// =========================================================

import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    type: z.enum(['update', 'writing', 'note']),
    date: z.coerce.date(),
    excerpt: z.string().optional(),
    tags: z.array(z.string()).default([]),
    readTime: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const research = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    order: z.number().default(0),
    items: z.array(
      z.object({
        type: z.enum(['paper', 'book', 'journal', 'thesis', 'dataset']),
        title: z.string(),
        author: z.string().optional(),
        link: z.string().url().optional(),
        status: z.enum(['queued', 'now', 'finished', 'browsing', 'skimmed']).default('queued'),
      })
    ).default([]),
  }),
});

const places = defineCollection({
  type: 'content',
  schema: z.object({
    name: z.string(),
    region: z.string().optional(),
    visitedWhen: z.string().optional(),
    photo: z.string().optional(),         // path under public/places/
    photoStyle: z.enum(['default', 'alt-1', 'alt-2', 'alt-3', 'alt-4']).default('default'),
    x: z.number().min(0).max(100),         // position on the web SVG, %
    y: z.number().min(0).max(100),
    order: z.number().default(0),
  }),
});

const books = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    author: z.string().optional(),
    category: z.string().optional(),
    coverStyle: z.enum(['default', 'b2', 'b3', 'b4', 'b5', 'b6']).default('default'),
    rating: z.number().min(1).max(5).optional(),
    finishedAt: z.coerce.date().optional(),
  }),
});

const poems = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    author: z.string(),
    year: z.string().optional(),
    note: z.string().optional(),
  }),
});

const quotes = defineCollection({
  type: 'content',
  schema: z.object({
    text: z.string(),
    author: z.string(),
    context: z.string().optional(),
  }),
});

const certifications = defineCollection({
  type: 'content',
  schema: z.object({
    name: z.string(),
    issuer: z.string().optional(),
    code: z.string().optional(),
    status: z.enum(['in-progress', 'planned', 'done']),
    progress: z.number().min(0).max(100).default(0),
    targetWhen: z.string().optional(),
    order: z.number().default(0),
  }),
});

const timeline = defineCollection({
  type: 'content',
  schema: z.object({
    date: z.string(),                      // freeform, e.g. "2026 — present"
    title: z.string(),
    place: z.string().optional(),
    order: z.number().default(0),
  }),
});

const projects = defineCollection({
  type: 'content',
  schema: z.object({
    title: z.string(),
    tag: z.string().optional(),
    tags: z.array(z.string()).default([]),
    year: z.string().optional(),
    role: z.string().optional(),
    link: z.string().optional(),
    category: z.enum(['software', 'security', 'data', 'web', 'other']).default('software'),
    featured: z.boolean().default(false),
    order: z.number().default(0),
  }),
});

const downloads = defineCollection({
  type: 'data',
  schema: z.object({
    name: z.string(),
    file: z.string(),                       // path to the file in public/files/
    size: z.string().optional(),
    pages: z.number().optional(),
    format: z.enum(['pdf', 'md', 'zip', 'other']).default('pdf'),
    section: z.enum(['research', 'security', 'study', 'projects']),
    description: z.string(),
    order: z.number().default(0),
  }),
});

export const collections = {
  blog,
  research,
  places,
  books,
  poems,
  quotes,
  certifications,
  timeline,
  projects,
  downloads,
};
