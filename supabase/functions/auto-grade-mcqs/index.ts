import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { attemptId } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('*').eq('id', attemptId).maybeSingle();
    if (!attempt || (role !== 'admin' && attempt.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Attempt not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const { data: questions } = await admin.from('questions').select('id, type, points').eq('exam_id', attempt.exam_id);
    const { data: keys } = await admin.from('answer_keys').select('question_id, correct_option_id').eq('exam_id', attempt.exam_id);
    const keyMap = new Map((keys ?? []).map((k) => [k.question_id, k.correct_option_id]));

    let mcqScore = 0;
    let gradedMcqs = 0;
    let maxPoints = 0;
    const answers = (attempt.answers ?? {}) as Record<string, { selectedOptionId?: string }>;

    for (const q of questions ?? []) {
      maxPoints += Number(q.points ?? 0);
      if (q.type === 'mcq') {
        gradedMcqs += 1;
        if (answers[q.id]?.selectedOptionId && answers[q.id].selectedOptionId === keyMap.get(q.id)) {
          mcqScore += Number(q.points ?? 0);
        }
      }
    }

    const totalScore = mcqScore + Number(attempt.written_score ?? 0);
    await admin.from('attempts').update({ mcq_score: mcqScore, total_score: totalScore, updated_at: new Date().toISOString() }).eq('id', attemptId);
    return new Response(JSON.stringify({ mcqScore, totalScore, gradedMcqs, maxPoints }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
