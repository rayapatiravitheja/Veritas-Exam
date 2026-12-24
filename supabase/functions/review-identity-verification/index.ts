import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { admin, user, role } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const { verificationId, decision, note, reviewNote } = await req.json();
    const { data: ver } = await admin.from('identity_verifications').select('teacher_uid').eq('id', verificationId).maybeSingle();
    if (!ver || (role !== 'admin' && ver.teacher_uid !== user.id)) {
      return new Response(JSON.stringify({ error: 'Verification not found or permission denied.' }), { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    await admin.from('identity_verifications').update({
      status: decision,
      review_note: String(note ?? reviewNote ?? ''),
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', verificationId);
    return new Response(JSON.stringify({ verificationId, status: decision }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    if (err instanceof Response) return err;
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
