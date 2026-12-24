import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { examId, questionId, type, prompt, options, points, order, correctOptionId, rubric, rubricNotes } = await req.json();
    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    await admin.from('questions').update({
      type: type === 'mcq' ? 'mcq' : 'written',
      prompt: String(prompt ?? '').trim(),
      options: Array.isArray(options) ? options : [],
      points: Math.max(1, Number(points ?? 1)),
      order_index: Number(order ?? 0),
      updated_at: new Date().toISOString(),
    }).eq('id', questionId).eq('exam_id', examId);
    await admin.from('answer_keys').upsert({
      question_id: questionId,
      exam_id: examId,
      correct_option_id: correctOptionId ?? null,
      rubric: String(rubric ?? rubricNotes ?? ''),
      updated_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ ok: true, questionId }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
