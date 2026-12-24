import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['admin']);
    const { targetUid, role, status, reason } = await req.json();

    if (!targetUid || typeof targetUid !== 'string') {
      return new Response(JSON.stringify({ error: 'targetUid is required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (targetUid === user.id && (role !== 'admin' || status !== 'active')) {
      return new Response(JSON.stringify({ error: 'Admins cannot demote or suspend themselves.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: existing, error: fetchErr } = await admin
      .from('users')
      .select('role, status')
      .eq('id', targetUid)
      .maybeSingle();

    if (fetchErr || !existing) {
      return new Response(
        JSON.stringify({
          error: `Target user not found (${targetUid}): ${fetchErr?.message ?? 'no row'}`,
        }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    await admin.auth.admin.updateUserById(targetUid, {
      app_metadata: { role, status },
    });

    await admin
      .from('users')
      .update({ role, status, updated_at: new Date().toISOString() })
      .eq('id', targetUid);

    await admin.from('role_audit_logs').insert({
      target_uid: targetUid,
      actor_uid: user.id,
      old_role: existing.role,
      new_role: role,
      old_status: existing.status,
      new_status: status,
      reason: typeof reason === 'string' ? reason.slice(0, 500) : null,
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
