// Shared helpers for Pages Functions
// All API routes import from here.

export interface Env {
  DB: D1Database;
  FILES?: R2Bucket;
  TURNSTILE_SECRET?: string;
  ADMIN_EMAIL: string;
}

export const json = (data: unknown, status = 200, extra: HeadersInit = {}): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });

export const fail = (msg: string, status = 400): Response =>
  json({ ok: false, error: msg }, status);

// SHA-256 helper (used to hash IPs for rate-limiting / dedup)
export async function sha256(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// crypto.randomUUID is available in Workers
export const newId = () => crypto.randomUUID();

// Pull client IP from CF headers (falls back to "unknown")
export function clientIp(req: Request): string {
  return (
    req.headers.get('CF-Connecting-IP') ||
    req.headers.get('X-Forwarded-For')?.split(',')[0].trim() ||
    'unknown'
  );
}

// Hashed IP — never store raw IPs
export async function hashedIp(req: Request): Promise<string> {
  return sha256(clientIp(req));
}

// Parse FormData OR JSON body
export async function parseBody(req: Request): Promise<Record<string, string>> {
  const ct = req.headers.get('Content-Type') || '';
  if (ct.includes('application/json')) {
    return (await req.json()) as Record<string, string>;
  }
  const fd = await req.formData();
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) out[k] = String(v);
  return out;
}

// Verify Cloudflare Turnstile token (skip if no secret set — local dev)
export async function verifyTurnstile(
  token: string | undefined,
  secret: string | undefined,
  ip?: string,
): Promise<boolean> {
  if (!secret) return true; // local dev / not configured
  if (!token) return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token);
  if (ip) body.append('remoteip', ip);
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  });
  if (!res.ok) return false;
  const data = (await res.json()) as { success: boolean };
  return data.success === true;
}

// Sliding-window rate limiter using D1
// Returns { ok: true } if under limit, otherwise { ok: false, retryAfter }.
export async function rateLimit(
  db: D1Database,
  ipHash: string,
  route: string,
  maxPerMinute: number,
): Promise<{ ok: true } | { ok: false; retryAfter: number }> {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - (now % 60); // 60-second buckets
  // Read current bucket
  const row = await db
    .prepare('SELECT count FROM rate_limit WHERE ip_hash = ? AND route = ? AND window_start = ?')
    .bind(ipHash, route, windowStart)
    .first<{ count: number }>();
  const used = row?.count ?? 0;
  if (used >= maxPerMinute) {
    return { ok: false, retryAfter: 60 - (now % 60) };
  }
  // Upsert bucket
  await db
    .prepare(
      `INSERT INTO rate_limit (ip_hash, route, window_start, count) VALUES (?, ?, ?, 1)
       ON CONFLICT(ip_hash, route, window_start) DO UPDATE SET count = count + 1`
    )
    .bind(ipHash, route, windowStart)
    .run();
  // Best-effort cleanup of old buckets (older than 10 mins)
  await db
    .prepare('DELETE FROM rate_limit WHERE window_start < ?')
    .bind(now - 600)
    .run()
    .catch(() => {});
  return { ok: true };
}

// Check whether the request is from the admin (Cloudflare Access JWT header)
// Cloudflare Access injects Cf-Access-Authenticated-User-Email after auth.
export function adminEmail(req: Request, env: Env): string | null {
  const email = req.headers.get('Cf-Access-Authenticated-User-Email');
  if (!email) return null;
  if (email.toLowerCase() !== env.ADMIN_EMAIL.toLowerCase()) return null;
  return email;
}

// Append a row to the audit log
export async function audit(
  db: D1Database,
  actor: string,
  action: string,
  entity: string,
  entityId: string | null,
  meta: object,
  req: Request,
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO admin_audit (actor_email, action, entity, entity_id, ip_hash, ua, meta)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      actor,
      action,
      entity,
      entityId,
      await hashedIp(req),
      req.headers.get('User-Agent')?.slice(0, 500) ?? null,
      JSON.stringify(meta).slice(0, 4000),
    )
    .run();
}

// Simple email validator
export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

// Trim + cap input string
export function s(input: string | undefined, max = 1000): string {
  return String(input ?? '').trim().slice(0, max);
}
