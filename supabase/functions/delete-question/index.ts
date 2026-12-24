import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { examId, questionId } = await req.json();
    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    await admin.from('questions').delete().eq('id', questionId).eq('exam_id', examId);
    const { data: allQs } = await admin.from('questions').select('points').eq('exam_id', examId);
    const questionCount = allQs?.length ?? 0;
    const totalPoints = (allQs ?? []).reduce((sum, q) => sum + Number(q.points ?? 0), 0);
    await admin.from('exams').update({ question_count: questionCount, total_points: totalPoints, updated_at: new Date().toISOString() }).eq('id', examId);
    return new Response(JSON.stringify({ questionCount, totalPoints }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
