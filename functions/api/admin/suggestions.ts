// GET    /api/admin/suggestions                 — list (default: pending)
// PATCH  /api/admin/suggestions                 — body: { id, status }
//
// Protected by Cloudflare Access — the Cf-Access-Authenticated-User-Email
// header must match env.ADMIN_EMAIL.

import { Env, json, fail, adminEmail, audit, parseBody } from '../../_lib/helpers';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const actor = adminEmail(request, env);
  if (!actor) return fail('Unauthorised.', 401);

  const url = new URL(request.url);
  const status = url.searchParams.get('status') || 'pending';
  const limit  = Math.min(parseInt(url.searchParams.get('limit') || '50', 10), 200);

  const { results } = await env.DB
    .prepare(
      `SELECT id, topic, type, title, link, yourname, email, note, status, created_at
       FROM suggestion
       WHERE status = ?
       ORDER BY created_at DESC
       LIMIT ?`
    )
    .bind(status, limit)
    .all();

  return json({ ok: true, items: results });
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  const actor = adminEmail(request, env);
  if (!actor) return fail('Unauthorised.', 401);

  let body: Record<string, string>;
  try { body = await parseBody(request); } catch { return fail('Invalid body.'); }

  const id = String(body.id || '').trim();
  const status = String(body.status || '').trim();
  if (!id) return fail('Missing id.');
  if (!['approved', 'rejected', 'pending'].includes(status)) return fail('Invalid status.');

  await env.DB.prepare('UPDATE suggestion SET status = ? WHERE id = ?').bind(status, id).run();
  await audit(env.DB, actor, 'update', 'suggestion', id, { status }, request);

  return json({ ok: true });
};
