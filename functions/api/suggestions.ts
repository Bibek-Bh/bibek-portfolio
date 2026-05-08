// POST /api/suggestions
// Public endpoint — accepts a topic-locked suggestion, rate-limited
// per IP, optional Turnstile.

import {
  Env,
  json,
  fail,
  newId,
  hashedIp,
  parseBody,
  rateLimit,
  s,
  isEmail,
  verifyTurnstile,
} from '../_lib/helpers';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ipHash = await hashedIp(request);

  // 5 suggestions per IP per minute is plenty for humans, killing for bots
  const limit = await rateLimit(env.DB, ipHash, '/api/suggestions', 5);
  if (!limit.ok) {
    return fail('Too many requests, slow down.', 429);
  }

  let body: Record<string, string>;
  try {
    body = await parseBody(request);
  } catch {
    return fail('Invalid request body.');
  }

  // Optional Turnstile (only enforced if TURNSTILE_SECRET is set)
  const ok = await verifyTurnstile(
    body['cf-turnstile-response'],
    env.TURNSTILE_SECRET,
    request.headers.get('CF-Connecting-IP') ?? undefined,
  );
  if (!ok) return fail('CAPTCHA failed.', 400);

  const topic = s(body.topic, 200);
  const type  = s(body.type, 50);
  const title = s(body.title, 300);
  const link  = s(body.link, 1000);
  const yourname = s(body.yourname, 100);
  const email = s(body.email, 200);
  const note  = s(body.note, 2000);

  if (!topic || !title) return fail('Missing topic or title.');
  if (email && !isEmail(email)) return fail('That email looks invalid.');

  // Dedup-ish: refuse if same IP submitted exact same title in last hour
  const recent = await env.DB
    .prepare(
      `SELECT 1 FROM suggestion
       WHERE ip_hash = ? AND title = ? AND created_at > datetime('now', '-1 hour')
       LIMIT 1`
    )
    .bind(ipHash, title)
    .first();
  if (recent) return fail('Looks like you already sent this — thanks!', 200);

  await env.DB
    .prepare(
      `INSERT INTO suggestion (id, topic, type, title, link, yourname, email, note, ip_hash, ua)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      newId(),
      topic,
      type || null,
      title,
      link || null,
      yourname || null,
      email || null,
      note || null,
      ipHash,
      request.headers.get('User-Agent')?.slice(0, 500) ?? null,
    )
    .run();

  return json({ ok: true });
};
