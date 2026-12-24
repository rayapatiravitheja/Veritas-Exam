import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { attemptId, score, pointsAwarded } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('*').eq('id', attemptId).maybeSingle();
    if (!attempt || (role !== 'admin' && attempt.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Attempt not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const writtenScore = Number(score ?? pointsAwarded ?? 0);
    const totalScore = Number(attempt.mcq_score ?? 0) + writtenScore;
    await admin.from('attempts').update({ written_score: writtenScore, total_score: totalScore, updated_at: new Date().toISOString() }).eq('id', attemptId);
    return new Response(JSON.stringify({ writtenScore, totalScore, maxPoints: 0 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
