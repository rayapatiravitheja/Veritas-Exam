import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['student']);
    const { examId } = await req.json();
    const { data: exam } = await admin.from('exams').select('*').eq('id', examId).maybeSingle();
    if (!exam || exam.status !== 'published') {
      return new Response(JSON.stringify({ error: 'Exam is not published.' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const nowMs = Date.now();
    const opensAtMs = exam.opens_at ? new Date(exam.opens_at).getTime() : 0;
    const closesAtMs = exam.closes_at ? new Date(exam.closes_at).getTime() : Number.MAX_SAFE_INTEGER;

    if (opensAtMs > 0 && nowMs < opensAtMs) {
      return new Response(
        JSON.stringify({ error: `Exam has not opened yet. Opens at ${new Date(opensAtMs).toLocaleString()}.` }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    if (closesAtMs > 0 && nowMs > closesAtMs) {
      return new Response(
        JSON.stringify({ error: 'Exam window has already closed.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: acc } = await admin.from('accommodations').select('*').eq('exam_id', examId).eq('student_uid', user.id).maybeSingle();
    const attemptId = `${examId}_${user.id}`;
    const { data: existing } = await admin.from('attempts').select('*').eq('id', attemptId).maybeSingle();

    let attempt = existing;
    if (!attempt) {
      const extraMin = Number(acc?.extra_minutes ?? 0);
      const expiresAtMs = Math.min(nowMs + (Number(exam.duration_minutes) + extraMin) * 60_000, new Date(exam.closes_at).getTime());
      const { data: created, error } = await admin.from('attempts').insert({
        id: attemptId,
        exam_id: examId,
        student_uid: user.id,
        teacher_uid: exam.teacher_uid,
        status: 'in_progress',
        expires_at: new Date(expiresAtMs).toISOString(),
      }).select('*').single();
      if (error) throw error;
      attempt = created;
    }

    const { data: questions } = await admin.from('questions').select('id, type, prompt, options, points, order_index').eq('exam_id', examId).order('order_index');
    const answersObj = (attempt.answers ?? {}) as Record<string, { selectedOptionId?: string | null; textAnswer?: string | null }>;
    const responses = Object.entries(answersObj).map(([questionId, ans]) => ({
      questionId,
      type: ans?.selectedOptionId ? 'mcq' : 'short_answer',
      selectedOptionId: ans?.selectedOptionId ?? null,
      textAnswer: ans?.textAnswer ?? '',
      savedAtMs: Date.now(),
    }));

    return new Response(JSON.stringify({
      examId,
      attemptId: attempt.id,
      attempt: { attemptId: attempt.id, status: attempt.status, expiresAtMs: new Date(attempt.expires_at).getTime() },
      status: attempt.status,
      expiresAtMs: new Date(attempt.expires_at).getTime(),
      serverNowMs: nowMs,
      questions: (questions ?? []).map((q) => ({ ...q, order: q.order_index })),
      responses,
      proctoringConsented: Boolean(attempt.proctoring_consent_at),
      waiveCamera: acc?.waive_camera === true,
      waiveFullscreen: acc?.waive_fullscreen === true,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
