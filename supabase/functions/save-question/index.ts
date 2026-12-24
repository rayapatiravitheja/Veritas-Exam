import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const body = await req.json();
    const { examId, questionId, type, prompt, options, points, order, correctOptionId, rubric, rubricNotes } = body;

    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const qPayload = {
      exam_id: examId,
      type: type === 'mcq' ? 'mcq' : 'written',
      prompt: String(prompt ?? '').trim(),
      options: Array.isArray(options) ? options : [],
      points: Math.max(1, Number(points ?? 1)),
      order_index: Number(order ?? 0),
      updated_at: new Date().toISOString(),
    };

    let savedId = questionId;
    if (savedId) {
      await admin.from('questions').update(qPayload).eq('id', savedId).eq('exam_id', examId);
    } else {
      const { data: inserted, error: insErr } = await admin
        .from('questions')
        .insert(qPayload)
        .select('id')
        .single();
      if (insErr || !inserted) throw insErr ?? new Error('Insert failed');
      savedId = inserted.id;
    }

    await admin.from('answer_keys').upsert({
      question_id: savedId,
      exam_id: examId,
      correct_option_id: correctOptionId ?? null,
      rubric: String(rubric ?? rubricNotes ?? ''),
      updated_at: new Date().toISOString(),
    });

    const { data: allQs } = await admin.from('questions').select('points').eq('exam_id', examId);
    const questionCount = allQs?.length ?? 0;
    const totalPoints = (allQs ?? []).reduce((sum, q) => sum + Number(q.points ?? 0), 0);

    await admin.from('exams').update({ question_count: questionCount, total_points: totalPoints, updated_at: new Date().toISOString() }).eq('id', examId);

    return new Response(JSON.stringify({ questionId: savedId, questionCount, totalPoints }), {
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
