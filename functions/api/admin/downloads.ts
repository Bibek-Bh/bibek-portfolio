// GET /api/admin/downloads — list recent download events (paginated).
// Protected by Cloudflare Access.

import { Env, json, fail, adminEmail } from '../../_lib/helpers';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const actor = adminEmail(request, env);
  if (!actor) return fail('Unauthorised.', 401);

  const url    = new URL(request.url);
  const limit  = Math.min(parseInt(url.searchParams.get('limit')  || '100', 10), 500);
  const offset = parseInt(url.searchParams.get('offset') || '0', 10);
  const file   = url.searchParams.get('file');

  let query =
    `SELECT id, file_key, file_name, name, email, organisation, purpose, note, consent_at
     FROM download_log`;
  const args: unknown[] = [];
  if (file) { query += ' WHERE file_key = ?'; args.push(file); }
  query += ' ORDER BY consent_at DESC LIMIT ? OFFSET ?';
  args.push(limit, offset);

  const { results } = await env.DB.prepare(query).bind(...args).all();

  // Aggregate counts per file for the dashboard top-line
  const { results: byFile } = await env.DB
    .prepare(
      `SELECT file_name, file_key, COUNT(*) AS n
       FROM download_log
       GROUP BY file_key
       ORDER BY n DESC
       LIMIT 20`
    )
    .all();

  return json({ ok: true, items: results, byFile });
};
