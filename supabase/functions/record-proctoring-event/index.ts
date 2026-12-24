import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['student']);
    const { attemptId, type, severity, message, snapshotStoragePath } = await req.json();
    const { data: attempt } = await admin.from('attempts').select('exam_id, teacher_uid').eq('id', attemptId).eq('student_uid', user.id).maybeSingle();
    if (!attempt) return new Response(JSON.stringify({ error: 'Attempt not found.' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data: inserted, error } = await admin.from('proctoring_events').insert({
      exam_id: attempt.exam_id,
      attempt_id: attemptId,
      student_uid: user.id,
      teacher_uid: attempt.teacher_uid,
      type: String(type ?? 'other'),
      severity: severity === 'high' || severity === 'low' ? severity : 'medium',
      message: String(message ?? ''),
      snapshot_path: snapshotStoragePath ?? null,
      expires_at: expiresAt,
    }).select('id').single();
    if (error || !inserted) throw error ?? new Error('Insert failed');

    const { count } = await admin.from('proctoring_events').select('id', { count: 'exact', head: true }).eq('attempt_id', attemptId);
    return new Response(JSON.stringify({ violationId: inserted.id, violationCount: count ?? 1 }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
