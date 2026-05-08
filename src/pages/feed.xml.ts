// Auto-generated RSS feed — built from src/content/blog/*.md
// Output: /feed.xml at build time.

import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';

export async function GET(context: APIContext) {
  const posts = (await getCollection('blog', ({ data }) => !data.draft))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  return rss({
    title: 'Bibek Bhandari — Blog',
    description:
      'Updates, writing, and notes from Bibek — IT graduate, ICT researcher, and cybersecurity-focused developer.',
    site: context.site!,
    customData: '<language>en-au</language><ttl>1440</ttl>',
    items: posts.map((p) => ({
      title: p.data.title.replace(/<[^>]+>/g, ''),
      link: `/blog/${p.slug}`,
      pubDate: p.data.date,
      description: p.data.excerpt ?? '',
      categories: [p.data.type, ...p.data.tags],
      author: 'bibekbhandari674@gmail.com (Bibek Bhandari)',
    })),
  });
}
