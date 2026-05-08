# Deploy guide — first-time setup

End-to-end checklist for getting the site live on Cloudflare Pages with the database, admin panel, and zero-trust auth all wired up. Plan ~2 hours the first time.

---

## 0. Before you start

You should have:

- [ ] **GitHub** account (Student Pack — you do)
- [ ] **Cloudflare** account (Student offer — you do)
- [ ] **Node.js 18+** installed locally — check with `node -v`
- [ ] (Optional) a domain name — you can ship without one and add it later

---

## 1. One-time local prep

```bash
# Open a terminal in the project folder
cd path/to/this/folder

# Copy styles.css into public/ (the legacy static-site stylesheet)
cp styles.css public/styles.css

# Install dependencies
npm install

# Try the dev server — should open at http://localhost:4321
npm run dev
```

Once you're happy with the local preview, stop the dev server (Ctrl+C) and continue.

> **Tip:** the old root-level HTML files (`index.html`, `about.html`, etc.) can stay during this transition. They're not used by Astro — Astro builds to `dist/`. Once everything works on Cloudflare, delete them.

---

## 2. Push to GitHub

```bash
git init
git add .
git commit -m "Initial Astro + Cloudflare project"

# Create a new repo on GitHub (e.g. `bibek-portfolio`), then:
git branch -M main
git remote add origin https://github.com/your-username/bibek-portfolio.git
git push -u origin main
```

---

## 3. Create the Cloudflare resources

Sign in to [dash.cloudflare.com](https://dash.cloudflare.com).

### 3a. Wrangler login (one-time)

```bash
npx wrangler login
```

A browser window opens. Authorise the CLI.

### 3b. Create the D1 database

```bash
npx wrangler d1 create bibek-db
```

Output looks like:

```
✅ Successfully created DB 'bibek-db'
[[d1_databases]]
binding = "DB"
database_name = "bibek-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

**Copy the `database_id`** and paste it into `wrangler.toml`, replacing `REPLACE_ME_WITH_UUID_FROM_WRANGLER`.

### 3c. Apply the schema (remote)

```bash
npx wrangler d1 execute bibek-db --remote --file=migrations/0001_init.sql
```

You should see something like *Executed 5 commands*.

### 3d. Create the R2 bucket (file storage — optional but recommended)

```bash
npx wrangler r2 bucket create bibek-files
```

You'll upload PDFs / writeups here later via the dashboard or `wrangler r2 object put`.

---

## 4. Connect the GitHub repo to Cloudflare Pages

Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.

- **Repository:** the GitHub repo you just pushed.
- **Framework preset:** *Astro* (Cloudflare auto-detects).
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Environment variables (build):** leave blank for now.

Click **Save and Deploy**. First build takes ~90 seconds. Once green, you'll have a `*.pages.dev` URL.

---

## 5. Bind D1 + R2 to the Pages project

Pages doesn't auto-read `wrangler.toml` for bindings — you do this in the dashboard once.

Pages project → **Settings** → **Functions** → **D1 database bindings** → **Add binding**:

- Variable name: `DB`
- D1 database: `bibek-db`

Same area, **R2 bucket bindings** → **Add binding**:

- Variable name: `FILES`
- Bucket: `bibek-files`

Same area, **Environment variables** → **Add**:

| Variable | Value |
|----------|-------|
| `ADMIN_EMAIL` | `bibekbhandari674@gmail.com` |
| `SITE_URL` | `https://yourdomain.com` (or the `*.pages.dev` URL for now) |

**Re-deploy** (Deployments → top-right → Retry deployment) so the bindings take effect.

---

## 6. Lock down the admin path with Cloudflare Access

This is the magic step — your `/_admin/*` and `/api/admin/*` paths become reachable only after you log in via Cloudflare's zero-trust gateway. Free for personal use.

Cloudflare dashboard → **Zero Trust** → first-time wizard if needed (pick a free team name).

Then **Access** → **Applications** → **Add an application** → **Self-hosted**:

- **Application name:** `bibek-admin`
- **Session duration:** 8 hours
- **Application domain:** your Pages URL or custom domain — for example:
  - Domain: `your-domain.com`
  - Path: `/_admin*`
- **Add another application path** for the API:
  - Same domain, path: `/api/admin*`

Next → **Add a policy**:

- Policy name: `Only me`
- Action: **Allow**
- Configure rules → **Selector: Emails** → enter `bibekbhandari674@gmail.com`

Save. You're now the only person on Earth who can reach `/_admin/` or `/api/admin/*`. Everyone else gets a Cloudflare login screen, then a denial.

> Cloudflare Access automatically injects the `Cf-Access-Authenticated-User-Email` header into requests that pass policy. The Pages Functions check that header against `ADMIN_EMAIL` as a defence-in-depth measure.

---

## 7. (Optional) Cloudflare Turnstile for forms

Cloudflare dashboard → **Turnstile** → **Add site**:

- Domain: your site domain
- Widget mode: **Managed**

Copy the **site key** and **secret key**.

In Pages project → **Settings** → **Environment variables**:

- `PUBLIC_TURNSTILE_SITE_KEY` = the site key
- `TURNSTILE_SECRET` = the secret (mark as encrypted)

Re-deploy. The suggestion + download forms now require Turnstile to submit.

> If you skip this step, forms still work — the helper just bypasses verification when no secret is set.

---

## 8. Custom domain

Pages project → **Custom domains** → **Set up a domain** → enter `yourdomain.com`. Cloudflare auto-provisions TLS.

Update `SITE_URL` env var and `astro.config.mjs` accordingly, then re-deploy.

---

## 9. Final hardening checks

In the Cloudflare dashboard:

- **SSL/TLS** → **Edge Certificates** → enable **Always Use HTTPS** ✓
- **SSL/TLS** → set encryption to **Full (strict)**
- **SSL/TLS** → **Edge Certificates** → enable **HSTS** (start with 1 year, bump to 2 years + preload after a month of stability)
- **Security** → **WAF** → **Bot Fight Mode** ON
- **Security** → **Settings** → **Security Level: High**

---

## 10. Day-to-day workflow

Adding a new blog post:

```bash
# In src/content/blog/, create a new .md file:
echo '---
title: My new post
type: note
date: 2026-05-08
excerpt: A one-liner.
tags: [productivity]
---

The body of the post in markdown.
' > src/content/blog/2026-05-08-my-post.md

git add .
git commit -m "blog: my new post"
git push
```

Cloudflare auto-rebuilds in ~60 seconds. RSS feed updates automatically.

Same workflow for any other collection (`places/`, `books/`, `quotes/`, etc.).

---

## 11. Reviewing suggestions / downloads

Visit `https://yourdomain.com/_admin/`. Cloudflare prompts for login → you're in. The dashboard shows pending suggestions and recent downloads. Approve / reject buttons update the DB live.

---

## Troubleshooting

**"D1 binding not found"** — you forgot step 5 (bind DB in Pages settings). Re-deploy after binding.

**Admin page returns blank or redirects to a login screen forever** — Cloudflare Access is enforcing. Make sure your email matches the policy in step 6.

**"Cannot find package 'astro'"** — run `npm install` again.

**RSS feed has wrong URL** — set `SITE_URL` env var (step 5) and re-deploy. The RSS uses `Astro.site` which comes from `astro.config.mjs`'s `site` field.

**Forms return CAPTCHA failed** — either set `TURNSTILE_SECRET` (step 7) or remove the secret to disable verification.

**Build fails locally with a content error** — check `src/content/config.ts` matches the frontmatter in your markdown files. Astro's content schema is strict.

---

## What's deferred

Phase 3b (full admin CRUD UI) isn't in this initial release. The current admin page reads suggestions + downloads. To author posts/places/etc. through the admin instead of git, the future work is:

1. Move chosen collections into D1 (the schema is sketched in `migrations/0001_init.sql`, commented out).
2. Switch the matching pages to read from D1 at build time (still static — Astro fetches at build).
3. Add `/_admin/posts`, `/_admin/places`, etc. with a markdown editor and form fields.

Estimated effort: one weekend each. Tackle them after you've lived with the v2 site for a couple of weeks and know which workflows actually hurt.
