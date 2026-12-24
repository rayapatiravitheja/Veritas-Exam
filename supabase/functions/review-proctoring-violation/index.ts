import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { violationId, decision, review, note, reviewNote } = await req.json();
    const { data: ev } = await admin.from('proctoring_events').select('teacher_uid').eq('id', violationId).maybeSingle();
    if (!ev || (role !== 'admin' && ev.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Event not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const finalStatus = decision ?? review ?? 'confirmed';
    await admin.from('proctoring_events').update({ reviewed: true, review_note: String(note ?? reviewNote ?? '') }).eq('id', violationId);
    return new Response(JSON.stringify({ violationId, reviewStatus: finalStatus }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
