# Security Policy & Threat Model

> Doubles as the policy linked from `.well-known/security.txt` and as a
> portfolio artefact for the `~/security` page. Update as the site evolves.

## 1. Scope

This document covers the static site (`bibek-portfolio`) and, once Phase 3
is live, the admin and API on the same domain. Third-party services
(Formspree, ipapi.co, HIBP, etc.) are out of scope — see the relevant
provider's policy.

## 2. Reporting a vulnerability

- Email: **bibekbhandari674@gmail.com**
- Expected response: within 72 hours
- Please include: reproduction steps, environment, screenshots / PoC, and the
  rough impact you believe the issue has.

I will not pursue legal action against good-faith researchers who:

- Don't access data that isn't theirs
- Don't degrade service for other users
- Give a reasonable amount of time before public disclosure (90 days)

## 3. Assets (what we're protecting)

| Asset | Sensitivity | Notes |
|-------|-------------|-------|
| Personal posts and notes | Low (public) | Public by design |
| Source code | Low | Public on GitHub |
| Visitor download log (Phase 3+) | Medium | Names + emails of downloaders |
| Suggestion submissions | Medium | May contain emails |
| Admin credentials | High | Single user — me |
| Database (Phase 3+) | High | Site content + logs |
| Admin API tokens (Phase 3+) | Critical | Should never leak |

## 4. Threat model — STRIDE

A condensed STRIDE analysis. Updated when the architecture changes.

### Spoofing
- **Threat:** Attacker impersonates the admin (me) to publish content or harvest data.
- **Mitigations:** Cloudflare Access in front of admin (zero-trust, OAuth + email magic link), MFA on the underlying account, single allow-listed email, no public registration anywhere.

### Tampering
- **Threat:** Attacker modifies content, code, or admin database.
- **Mitigations:** Branch protection on `main` (required PR review even by self, signed commits), CI builds from clean source only, D1 backups via wrangler nightly, integrity hashes on third-party scripts (none currently loaded).

### Repudiation
- **Threat:** Action happens but cannot be proven.
- **Mitigations:** Append-only audit log table (`admin_audit`) with timestamp, actor, action, target, IP. Cloudflare logs retained 7 days on free tier (longer via Workers + R2 if needed).

### Information disclosure
- **Threat:** Visitor data leaks (download log, submissions, IPs).
- **Mitigations:**
  - Encryption in transit (TLS 1.3, HSTS preload).
  - Encryption at rest (D1 native).
  - No PII collected on the public side without explicit consent (download form has consent checkbox; otherwise only voluntary contact form).
  - Admin endpoints behind Cloudflare Access — never publicly reachable.
  - `referrer-policy: strict-origin-when-cross-origin` so external sites don't see internal paths.
  - `meta name="referrer" content="no-referrer"` on the Cyberscan page so third-party search queries don't leak the site as referrer.

### Denial of service
- **Threat:** Attacker floods the API or admin or the public site.
- **Mitigations:** Cloudflare's edge automatically absorbs L3/L4. WAF rules block common bot patterns. Workers rate-limited per-IP via Durable Object (Phase 3+). Pages traffic is unmetered.

### Elevation of privilege
- **Threat:** A regular visitor gains admin access.
- **Mitigations:** No public path to admin. Session cookie scoped to the admin subdomain (or admin path) only, HttpOnly + Secure + SameSite=Strict. Short-lived JWTs (15 min) with refresh-token rotation. Server-side authorisation check on every admin endpoint — no client-only checks.

## 5. Hardening checklist

### Transport
- [x] HTTPS only, HSTS preload (`max-age=63072000; includeSubDomains; preload`)
- [x] TLS 1.2+ only (Cloudflare default)
- [x] HTTP/2 + HTTP/3 enabled (Cloudflare default)

### Browser headers
- [x] `Content-Security-Policy` with allow-list for inline scripts I control
- [x] `X-Frame-Options: DENY` (and `frame-ancestors 'none'` in CSP)
- [x] `X-Content-Type-Options: nosniff`
- [x] `Referrer-Policy: strict-origin-when-cross-origin`
- [x] `Permissions-Policy` denying geolocation, camera, mic, payment, USB by default
- [x] `Cross-Origin-Opener-Policy: same-origin`
- [x] `Cross-Origin-Resource-Policy: same-site`

### Cookies / sessions (Phase 3+)
- [ ] HttpOnly, Secure, SameSite=Strict
- [ ] 15-min JWT access token + 7-day rotating refresh token
- [ ] Logout invalidates server-side session record

### Input handling
- [x] All user-rendered content escaped (Cyberscan IP table escapes JSON)
- [ ] Markdown rendering (Phase 3+) sanitised with DOMPurify before insert
- [ ] All DB queries via parameterised statements / ORM (Phase 3+)
- [ ] File uploads validated by magic-bytes + extension allow-list (Phase 3+)
- [ ] File uploads stored in R2, not in the web root

### Authentication (Phase 3+)
- [ ] Cloudflare Access in front of admin — OAuth (GitHub) or email magic link
- [ ] Password fallback uses Argon2id (m=64MB, t=3, p=4)
- [ ] MFA mandatory (TOTP)
- [ ] Login rate-limited to 5/min per IP, then 15-min cooldown

### Anti-spam / abuse
- [ ] Cloudflare Turnstile on suggestion + download forms
- [ ] Honeypot field (hidden) — auto-reject if filled
- [ ] Per-IP rate limit at edge

### Backups
- [ ] D1 nightly export to R2 (encrypted)
- [ ] Quarterly restore drill — documented, timed
- [ ] Off-site copy (a second cloud account)

### Logging & monitoring
- [ ] Append-only `admin_audit` table for every admin write
- [ ] Cloudflare Logpush → R2 (free) for HTTP logs
- [ ] Email alert on: failed login (3+ in 5 min), 5xx spike, new admin session

### Dependencies
- [x] No npm dependencies in current static phase
- [ ] Dependabot enabled on GitHub (Phase 2+)
- [ ] `npm audit --production` in CI on every PR

### Secrets management
- [ ] All secrets in Cloudflare environment vars / Wrangler secrets — never in git
- [ ] `.env.example` committed; `.env` gitignored
- [ ] Quarterly secret rotation calendar

### Disclosure
- [x] `/.well-known/security.txt` published with contact + policy

## 6. Incident response runbook (sketch)

1. **Detect** — alert fires (failed-login spike, 5xx burst, manual report).
2. **Contain** — disable admin tokens, block offending IPs at edge.
3. **Eradicate** — restore from clean backup if integrity compromised; rotate secrets.
4. **Recover** — bring services back, monitor for recurrence.
5. **Lessons learnt** — public writeup if appropriate, update this doc.

## 7. Review cadence

- Threat model: every 6 months, or when architecture changes
- Hardening checklist: monthly
- Restore drill: quarterly
- Dependency audit: weekly (Dependabot) + manually on every release

---

*Last reviewed: 2026-05-07*
