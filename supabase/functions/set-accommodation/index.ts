import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const body = await req.json();
    const { examId, studentUid, extraMinutes, waiveCamera, waiveFullscreen } = body;

    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const id = `${examId}_${studentUid}`;
    await admin.from('accommodations').upsert({
      id,
      exam_id: examId,
      student_uid: studentUid,
      extra_minutes: Math.max(0, Math.min(300, Number(extraMinutes ?? 0))),
      waive_camera: waiveCamera === true,
      waive_fullscreen: waiveFullscreen === true,
      updated_at: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ ok: true, accommodationId: id }), {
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
