# Bibek Bhandari — Personal Site (v2)

A personal portfolio + blog + cybersecurity hub, built on **Astro + Cloudflare Pages + D1 + Pages Functions** with a private admin behind **Cloudflare Access**.

> **First time deploying?** → see **[`DEPLOY.md`](./DEPLOY.md)** for the step-by-step.
>
> **Architecture details?** → see **[`ARCHITECTURE.md`](./ARCHITECTURE.md)**.
>
> **Security model?** → see **[`SECURITY.md`](./SECURITY.md)**.

## Stack at a glance

- **Astro 4** — static site generator. Content as type-checked markdown collections.
- **Cloudflare Pages** — free hosting with edge CDN, automatic TLS.
- **Cloudflare D1** — SQLite database (5 GB free).
- **Pages Functions** — serverless API at `/api/*` (100 k req/day free).
- **Cloudflare Access** — zero-trust auth for `/_admin/*` and `/api/admin/*` (free for ≤50 seats).
- **Cloudflare R2** — S3-compatible object storage for downloadable files.
- **Cloudflare Turnstile** — privacy-friendly CAPTCHA replacement (free).

Total cost at personal traffic: **AU$0/month**. All on your Student Pack.

## Pages

| Path | What's there |
|------|--------------|
| `/` | Home — animated section labels, work tiles, recent feed |
| `/about` | About + skills + journey timeline (collection) |
| `/projects` | Project cards (collection), incl. dedicated cybersecurity section |
| `/security` | 🛡 Cybersecurity hub — cert tracker, tools, home lab, CTFs |
| `/cyberscan` | 🔎 Free cybersec tools — password breach, IP info, HIBP, CVE, etc. |
| `/research` | Reading lists grouped by topic + per-topic suggestion forms |
| `/blog` | Tabbed feed (updates / writing / notes), search, tags |
| `/blog/<slug>` | One URL per post, served from markdown |
| `/downloads` | Public files (consent-gated, logged to D1) |
| `/garden` | Books, places (interactive web), speeches, poems |
| `/contact` | Contact info + mailto form |
| `/feed.xml` | RSS, auto-built from `src/content/blog/` |
| `/sitemap-index.xml` | Auto-generated |
| `/_admin` | Private dashboard (Cloudflare Access required) |

## Folder layout

```
.
├── astro.config.mjs           # Astro + sitemap config
├── package.json               # deps + helper scripts
├── tsconfig.json
├── wrangler.toml              # Cloudflare bindings (D1, R2, env vars)
├── DEPLOY.md                  # ← read me first
├── ARCHITECTURE.md
├── SECURITY.md
│
├── src/
│   ├── layouts/Base.astro     # nav + footer + meta
│   ├── components/Nav.astro
│   ├── components/Footer.astro
│   ├── content/config.ts      # collection schemas
│   ├── content/blog/*.md      # blog posts
│   ├── content/research/*.md  # reading topics with item lists
│   ├── content/places/*.md
│   ├── content/books/*.md
│   ├── content/poems/*.md
│   ├── content/quotes/*.md
│   ├── content/certifications/*.md
│   ├── content/timeline/*.md
│   ├── content/projects/*.md
│   ├── content/downloads/*.json
│   └── pages/
│       ├── index.astro
│       ├── about.astro
│       ├── projects.astro
│       ├── security.astro
│       ├── cyberscan.astro
│       ├── research.astro
│       ├── blog.astro
│       ├── blog/[...slug].astro
│       ├── downloads.astro
│       ├── garden.astro
│       ├── contact.astro
│       ├── feed.xml.ts        # auto-generated RSS
│       └── _admin/index.astro # private dashboard
│
├── public/
│   ├── styles.css             # ← copy from project root after first checkout
│   ├── script.js
│   ├── cyberscan.js
│   ├── _headers               # security headers (HSTS, CSP, etc.)
│   ├── robots.txt
│   ├── .well-known/security.txt
│   └── files/                 # downloadable files (PDFs etc.)
│
├── functions/                 # Cloudflare Pages Functions
│   ├── _lib/helpers.ts        # shared: rate limit, auth, audit, parse, hash
│   └── api/
│       ├── suggestions.ts     # POST  public
│       ├── downloads/log.ts   # POST  public
│       └── admin/
│           ├── stats.ts       # GET   private (Cloudflare Access)
│           ├── suggestions.ts # GET, PATCH  private
│           └── downloads.ts   # GET   private
│
└── migrations/
    └── 0001_init.sql          # D1 schema
```

## Local development

```bash
npm install
npm run dev      # Astro dev server at http://localhost:4321
```

For local Pages Functions + D1 (rare, mainly when iterating on the API):

```bash
npm run db:migrate:local     # apply schema to local D1
npx wrangler pages dev ./dist --d1=DB=bibek-db
```

## Adding content

Each collection lives under `src/content/<name>/`. Drop a new `.md` file with the right frontmatter (the schema in `src/content/config.ts` will validate it on build).

### Blog post

```bash
cat > src/content/blog/2026-05-08-my-note.md <<'EOF'
---
title: A short title for the note
type: note          # update / writing / note
date: 2026-05-08
excerpt: One or two sentences.
tags: [python, productivity]
---

The body of the post, written in markdown.
EOF
```

### Research topic

Each topic has a list of `items` (papers, books, journals, theses, datasets):

```yaml
---
title: My new topic
order: 5
items:
  - { type: paper, title: 'Paper title', author: 'Smith et al.', status: now }
  - { type: book,  title: 'Book title',  author: 'A. N. Author', status: queued }
---

Optional intro markdown body.
```

### Place

```yaml
---
name: Cairns
region: AU
visitedWhen: 2025 · school holidays
photoStyle: alt-3
x: 60                 # web SVG position, 0-100 %
y: 20
order: 5
---

Story about the place.
```

### Certification

```yaml
---
name: AWS Security Specialty
issuer: AWS
code: SCS-C02
status: planned        # in-progress / planned / done
progress: 0
targetWhen: 2027
order: 7
---

Why this one and what I'm aiming for.
```

Commit, push, Cloudflare rebuilds in ~60 seconds. Done.

## Workflow once admin is enabled

For pure git-driven content: above. For approving suggestions or seeing who downloaded what: visit `/_admin/`, log in via Cloudflare Access, work through the queue.

Phase 3b will move chosen collections into D1 so the admin can also create/edit them. The schema is sketched (commented out) in `migrations/0001_init.sql`. Tackle it when you've lived with the v2 site for a few weeks and know which workflows actually hurt.
