// GET /api/admin/stats — top-line numbers for the admin dashboard
// Protected by Cloudflare Access.

import { Env, json, fail, adminEmail } from '../../_lib/helpers';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const actor = adminEmail(request, env);
  if (!actor) return fail('Unauthorised.', 401);

  const [pending, approved, rejected, downloads, recent7d] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM suggestion WHERE status = 'pending'").first<{ n: number }>(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM suggestion WHERE status = 'approved'").first<{ n: number }>(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM suggestion WHERE status = 'rejected'").first<{ n: number }>(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM download_log").first<{ n: number }>(),
    env.DB
      .prepare("SELECT COUNT(*) AS n FROM download_log WHERE consent_at > datetime('now', '-7 days')")
      .first<{ n: number }>(),
  ]);

  return json({
    ok: true,
    suggestions: { pending: pending?.n ?? 0, approved: approved?.n ?? 0, rejected: rejected?.n ?? 0 },
    downloads:   { total: downloads?.n ?? 0, last7d: recent7d?.n ?? 0 },
  });
};
