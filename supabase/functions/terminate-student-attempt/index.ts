import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { attemptId, reason } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('teacher_uid').eq('id', attemptId).maybeSingle();
    if (!attempt || (role !== 'admin' && attempt.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Attempt not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    await admin.from('attempts').update({ status: 'terminated', termination_reason: String(reason ?? ''), submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', attemptId);
    return new Response(JSON.stringify({ attemptId, status: 'terminated' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
