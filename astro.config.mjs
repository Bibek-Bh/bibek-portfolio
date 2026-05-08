// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Update SITE_URL to your real domain after first deploy.
// This drives canonical URLs in RSS, sitemap, and meta tags.
const SITE_URL = process.env.SITE_URL || 'https://yourdomain.com';

export default defineConfig({
  site: SITE_URL,
  output: 'static',                  // pure static — Pages Functions handle dynamic routes
  trailingSlash: 'never',
  build: {
    format: 'file',                  // /about.html instead of /about/index.html
    inlineStylesheets: 'auto',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/_admin'),  // admin not indexed
    }),
  ],
  vite: {
    server: {
      headers: {
        // Local dev gets the same security baseline
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
      },
    },
  },
});
