# Architecture roadmap — full DB-backed admin

> Plan for migrating the static site to a database-backed setup with a
> private admin panel, while keeping the public surface fast and secure.

## TL;DR — the stack

- **Frontend:** [Astro](https://astro.build) — static pages + islands. Outputs static HTML by default.
- **Hosting:** [Cloudflare Pages](https://pages.cloudflare.com/) — free, edge-distributed, HTTPS, Git deploys.
- **Database:** [Cloudflare D1](https://developers.cloudflare.com/d1/) — SQLite at the edge, 5 GB free.
- **API / Workers:** [Cloudflare Workers](https://workers.cloudflare.com/) — 100 k requests/day free.
- **File storage:** [Cloudflare R2](https://developers.cloudflare.com/r2/) — S3-compatible, 10 GB free.
- **Admin auth:** [Cloudflare Access](https://www.cloudflare.com/zero-trust/products/access/) — zero-trust, free for ≤50 users.
- **CAPTCHA:** [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) — free, no-CAPTCHA replacement.
- **Source / CI:** GitHub (Student Pack) + GitHub Actions.

> Everything in this stack is on a free or Student-Pack tier. You will not
> pay anything to run this site at typical personal traffic levels.

## Why this combination

- **No servers to patch.** Workers and Pages are serverless. D1 and R2 are managed.
- **Edge-distributed.** Site is fast worldwide; admin is reachable from anywhere with low latency.
- **Industry-grade security baseline.** TLS, DDoS protection, WAF, bot management — all on the free tier.
- **Real database.** SQL with migrations, not flat files.
- **Single dashboard.** One Cloudflare account manages everything (DNS, hosting, DB, files, auth).
- **Open architecture.** If you ever want to leave Cloudflare, Astro builds plain HTML, D1 exports to standard SQLite.

## Folder layout (target)

```
.
├── src/
│   ├── pages/                    # Astro pages → static HTML
│   │   ├── index.astro
│   │   ├── blog/[slug].astro     # one URL per blog post
│   │   ├── research/index.astro
│   │   ├── garden/index.astro
│   │   └── ...
│   ├── layouts/
│   │   ├── BaseLayout.astro      # nav + footer
│   │   └── PostLayout.astro
│   ├── components/
│   │   ├── PostCard.astro
│   │   ├── ReadingTopic.astro
│   │   ├── PlaceWeb.astro
│   │   └── ...
│   └── styles/
│       └── global.css            # imported once
├── content/                      # local content for static build
│   ├── blog/
│   │   └── 2026-05-05-portfolio.md
│   ├── research/
│   ├── places/
│   └── books/
├── public/                       # static assets
│   ├── files/                    # downloads
│   ├── _headers                  # security headers
│   ├── robots.txt
│   └── .well-known/
│       └── security.txt
├── workers/                      # Cloudflare Workers (the API)
│   ├── api.ts                    # main router
│   ├── routes/
│   │   ├── admin.ts              # CRUD, behind Cloudflare Access
│   │   ├── public.ts             # suggestion form + download log
│   │   └── feed.ts               # rebuild RSS on update
│   └── lib/
│       ├── db.ts                 # D1 client
│       ├── audit.ts              # append-only audit log
│       └── ratelimit.ts
├── migrations/
│   └── 0001_init.sql
├── wrangler.toml                 # Cloudflare config
├── astro.config.mjs
├── package.json
└── README.md
```

## Database schema (D1 / SQLite)

```sql
-- =========================================================
-- 0001_init.sql — initial schema
-- =========================================================

CREATE TABLE post (
  id          TEXT PRIMARY KEY,
  type        TEXT NOT NULL CHECK (type IN ('update','writing','note')),
  title       TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  excerpt     TEXT,
  body_md     TEXT NOT NULL,
  tags        TEXT,                  -- comma-separated
  published   INTEGER NOT NULL DEFAULT 0,
  published_at DATETIME,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_post_published_at ON post(published_at DESC) WHERE published = 1;

CREATE TABLE reading_topic (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  ord         INTEGER DEFAULT 0
);

CREATE TABLE reading_item (
  id          TEXT PRIMARY KEY,
  topic_id    TEXT NOT NULL REFERENCES reading_topic(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,         -- paper, book, journal, thesis, dataset
  title       TEXT NOT NULL,
  author      TEXT,
  link        TEXT,
  status      TEXT NOT NULL DEFAULT 'queued',  -- queued, now, finished, dropped
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE place (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  region      TEXT,
  story       TEXT,
  visited_when TEXT,
  photo_key   TEXT,                  -- R2 object key
  x_pct       REAL,                  -- 0-100, position on the web SVG
  y_pct       REAL,
  ord         INTEGER DEFAULT 0
);

CREATE TABLE book (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  author      TEXT,
  category    TEXT,                  -- philosophy, fiction, history, etc.
  note        TEXT,
  cover_key   TEXT,                  -- R2 object key
  rating      INTEGER,
  finished_at DATE
);

CREATE TABLE poem (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  author      TEXT,
  year        TEXT,
  body        TEXT NOT NULL          -- preserve line breaks
);

CREATE TABLE quote (
  id          TEXT PRIMARY KEY,
  text        TEXT NOT NULL,
  author      TEXT,
  context     TEXT
);

CREATE TABLE certification (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  issuer      TEXT,
  status      TEXT NOT NULL,         -- in_progress, planned, done
  progress    INTEGER DEFAULT 0,     -- 0-100
  target_when TEXT,
  note        TEXT,
  ord         INTEGER DEFAULT 0
);

-- ============ Public submissions ============

CREATE TABLE suggestion (
  id          TEXT PRIMARY KEY,
  topic       TEXT NOT NULL,
  type        TEXT,
  title       TEXT NOT NULL,
  link        TEXT,
  yourname    TEXT,
  email       TEXT,
  note        TEXT,
  ip_hash     TEXT,                  -- hashed for spam dedup, never raw
  status      TEXT NOT NULL DEFAULT 'pending',  -- pending, approved, rejected
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE download_log (
  id          TEXT PRIMARY KEY,
  file_key    TEXT NOT NULL,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  organisation TEXT,
  purpose     TEXT,
  note        TEXT,
  consent_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_hash     TEXT,
  ua          TEXT
);

-- ============ Admin & audit ============

CREATE TABLE admin_user (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  display_name TEXT,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE admin_audit (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_email TEXT NOT NULL,
  action      TEXT NOT NULL,         -- create, update, delete, login, logout
  entity      TEXT NOT NULL,         -- e.g. post, reading_item
  entity_id   TEXT,
  ip_hash     TEXT,
  ua          TEXT,
  meta        TEXT,                  -- JSON blob
  ts          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_audit_ts ON admin_audit(ts DESC);
```

## API surface (Workers)

```
GET    /api/posts?type=&tag=&q=          public, paginated
GET    /api/feed.xml                     public, RSS
GET    /api/places                       public
POST   /api/suggestions                  public (Turnstile + rate-limit)
POST   /api/downloads/log                public (Turnstile + consent)
GET    /api/downloads/file/:key          public, signed URL via R2

# All below behind Cloudflare Access (admin only)
POST   /admin/posts
PUT    /admin/posts/:id
DELETE /admin/posts/:id
GET    /admin/audit
GET    /admin/suggestions
POST   /admin/suggestions/:id/approve
POST   /admin/files/upload               returns R2 key
GET    /admin/downloads/log              who downloaded what
```

## Phased migration plan

### Phase 1 — Hardening & cyberscan (this session) ✅
- ✅ `_headers` — security header baseline
- ✅ `robots.txt` + `security.txt`
- ✅ `cyberscan.html` — privacy-first tools page
- ✅ `SECURITY.md` — threat model

### Phase 2 — Astro migration (1 weekend)
- Convert each HTML page to an Astro file
- Move content into markdown collections (`src/content/`)
- Re-create the layouts as components
- Configure Cloudflare Pages: connect GitHub repo, build with `npm run build`
- Move `_headers`, `robots.txt`, etc. into `public/`
- DNS → Cloudflare proxy, enable HSTS preload after 30 days

### Phase 3 — Database & API (2-3 weekends)
- Provision D1 (`wrangler d1 create bibek-db`) and apply `0001_init.sql`
- Provision R2 bucket for files
- Build Workers API with the routes above (read-only first, then writes)
- Switch Astro pages to fetch from D1 at build time (SSG with API)
- Set up Cloudflare Access — application = `admin.yourdomain.com` (or `/admin/*`)
  - Identity: GitHub OAuth via Cloudflare Access
  - Policy: only `bibekbhandari674@gmail.com`
  - Session length: 8 hours
- Build the admin SPA (Astro + Solid/React) inside `/admin/*`
  - List, create, edit, delete each entity
  - Markdown editor with preview (CodeMirror or Monaco)
  - File upload → R2
  - Suggestion moderation queue
  - Download log viewer
  - Audit log viewer

### Phase 4 — Hardening polish (1 weekend, ongoing)
- Add Turnstile to public forms
- Wire up rate limiter (Durable Object)
- Logpush → R2 for HTTP logs
- Nightly D1 export → R2 (encrypted)
- GitHub Actions CI: `npm test`, `npm audit`, lint
- Quarterly restore drill calendar
- Write up the security journey on `~/security` — this is portfolio material

### Phase 5 — Bonus / future
- Per-post permalink pages (`/blog/the-slug`)
- Comments via giscus (GitHub Discussions)
- Newsletter via Buttondown free tier
- Webmentions
- Search via [Pagefind](https://pagefind.app) (built-in to Astro, fully static)
- Dark/light theme toggle
- Internationalisation (English + Nepali)

## Cost expectations

| Service | Free tier | Likely usage |
|---------|-----------|--------------|
| Cloudflare Pages | unmetered traffic | well within |
| D1 | 5 GB, 5 M reads/day | well within |
| Workers | 100 k requests/day | well within |
| R2 | 10 GB, 1 M class-A ops/month | well within |
| Cloudflare Access | 50 free seats | 1 needed |
| Turnstile | unlimited | within |
| GitHub | unlimited public repos | free always |

**Total expected monthly cost: AU$0 — even at 10× current personal-site traffic.**

## When to do what

- **Now:** keep using the static site, write blog posts in HTML, ship Phase 1 (done in this session).
- **Next free weekend:** Phase 2 (Astro). Site looks identical, content is in markdown.
- **A weekend later:** Phase 3a (D1 schema, read-only API). Site reads from DB.
- **One more weekend:** Phase 3b (admin UI). You're now editing through a web form.
- **Ongoing:** Phase 4 hardening + write up `~/security` capstone.

That's roughly a month of weekend work for a complete database-backed admin
with industry-standard security — 100% free, all on Cloudflare.

---

*Last updated: 2026-05-07*
