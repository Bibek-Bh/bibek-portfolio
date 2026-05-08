// @ts-check
import { defineConfig } from 'astro/config';

// Drives canonical URLs in RSS feeds, OG tags, and the per-post links.
// Set SITE_URL as a Cloudflare Pages env var if you want to override per env.
const SITE_URL = process.env.SITE_URL || 'https://itsmebibek.com';

export default defineConfig({
  site: SITE_URL,
  output: 'static',                  // pure static — Pages Functions handle dynamic routes
  trailingSlash: 'never',
  build: {
    format: 'file',                  // /about.html instead of /about/index.html
    inlineStylesheets: 'auto',
  },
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
