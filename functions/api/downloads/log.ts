// POST /api/downloads/log
// Records a download with consent. Returns 200 on success — the
// browser then triggers the actual file download.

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
} from '../../_lib/helpers';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ipHash = await hashedIp(request);

  const limit = await rateLimit(env.DB, ipHash, '/api/downloads/log', 10);
  if (!limit.ok) return fail('Too many download requests, slow down.', 429);

  let body: Record<string, string>;
  try {
    body = await parseBody(request);
  } catch {
    return fail('Invalid request body.');
  }

  const ok = await verifyTurnstile(
    body['cf-turnstile-response'],
    env.TURNSTILE_SECRET,
    request.headers.get('CF-Connecting-IP') ?? undefined,
  );
  if (!ok) return fail('CAPTCHA failed.', 400);

  const fileKey      = s(body.file, 500);
  const name         = s(body.name, 100);
  const email        = s(body.email, 200);
  const purpose      = s(body.purpose, 100);
  const organisation = s(body.organisation, 200);
  const note         = s(body.note, 2000);
  const consent      = s(body.consent, 10);

  if (!fileKey)              return fail('Missing file.');
  if (!name || !email)       return fail('Name and email are required.');
  if (!isEmail(email))       return fail('That email looks invalid.');
  if (!consent)              return fail('Consent is required.');

  await env.DB
    .prepare(
      `INSERT INTO download_log
        (id, file_key, file_name, name, email, organisation, purpose, note, ip_hash, ua)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      newId(),
      fileKey,
      fileKey.split('/').pop() ?? fileKey,
      name,
      email,
      organisation || null,
      purpose || null,
      note || null,
      ipHash,
      request.headers.get('User-Agent')?.slice(0, 500) ?? null,
    )
    .run();

  return json({ ok: true });
};
