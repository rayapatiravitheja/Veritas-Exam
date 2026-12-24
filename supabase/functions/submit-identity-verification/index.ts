import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['student']);
    const { examId, selfieStoragePath, idStoragePath } = await req.json();
    const { data: exam } = await admin.from('exams').select('teacher_uid').eq('id', examId).maybeSingle();
    if (!exam) return new Response(JSON.stringify({ error: 'Exam not found.' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    const verificationId = `${examId}_${user.id}`;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await admin.from('identity_verifications').upsert({
      id: verificationId,
      exam_id: examId,
      student_uid: user.id,
      teacher_uid: exam.teacher_uid,
      status: 'pending',
      selfie_path: selfieStoragePath,
      id_path: idStoragePath,
      expires_at: expiresAt,
    });
    return new Response(JSON.stringify({ verificationId, status: 'pending' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
