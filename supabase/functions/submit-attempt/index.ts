import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['student']);
    const { attemptId } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('*').eq('id', attemptId).eq('student_uid', user.id).maybeSingle();
    if (!attempt) {
      return new Response(JSON.stringify({ error: 'Attempt not found.' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const status = attempt.status === 'in_progress' ? 'submitted' : attempt.status;
    await admin.from('attempts').update({ status, submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', attemptId);
    return new Response(JSON.stringify({ attemptId, status }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
