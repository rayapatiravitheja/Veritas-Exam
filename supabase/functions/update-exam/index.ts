import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const body = await req.json();
    const { examId, title, description, durationMinutes, opensAtMs, closesAtMs, status } = body;

    const { data: exam } = await admin.from('exams').select('*').eq('id', examId).maybeSingle();
    if (!exam || (role !== 'admin' && exam.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Exam not found or permission denied.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof title === 'string') updates.title = title.trim();
    if (typeof description === 'string') updates.description = description.trim();
    if (typeof durationMinutes === 'number') updates.duration_minutes = durationMinutes;
    if (typeof opensAtMs === 'number') updates.opens_at = new Date(opensAtMs).toISOString();
    if (typeof closesAtMs === 'number') updates.closes_at = new Date(closesAtMs).toISOString();
    if (status === 'draft' || status === 'published' || status === 'closed') updates.status = status;

    const { data: updated, error } = await admin
      .from('exams')
      .update(updates)
      .eq('id', examId)
      .select('id, status')
      .single();

    if (error || !updated) throw error ?? new Error('Update failed');

    return new Response(JSON.stringify({ examId: updated.id, status: updated.status }), {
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
