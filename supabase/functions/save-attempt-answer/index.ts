import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['student']);
    const { attemptId, questionId, selectedOptionId, textAnswer } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('*').eq('id', attemptId).eq('student_uid', user.id).maybeSingle();
    if (!attempt || attempt.status !== 'in_progress') {
      return new Response(JSON.stringify({ error: 'Attempt is not active.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const answers = { ...(attempt.answers ?? {}), [questionId]: { selectedOptionId: selectedOptionId ?? null, textAnswer: textAnswer ?? '' } };
    await admin.from('attempts').update({ answers, updated_at: new Date().toISOString() }).eq('id', attemptId);
    return new Response(JSON.stringify({ ok: true, savedAtMs: Date.now() }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
