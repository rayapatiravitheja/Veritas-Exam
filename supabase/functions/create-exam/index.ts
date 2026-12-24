import { corsHeaders, requireVerifiedActiveActor } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { admin, user } = await requireVerifiedActiveActor(req, ['teacher', 'admin']);
    const body = await req.json();

    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const durationMinutes = Number(body.durationMinutes ?? 60);

    if (title.length < 2 || title.length > 200) {
      return new Response(JSON.stringify({ error: 'Title must be 2 to 200 characters.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const opensAt = body.opensAt
      ? new Date(body.opensAt).toISOString()
      : body.opensAtMs
        ? new Date(Number(body.opensAtMs)).toISOString()
        : new Date().toISOString();
    const closesAt = body.closesAt
      ? new Date(body.closesAt).toISOString()
      : body.closesAtMs
        ? new Date(Number(body.closesAtMs)).toISOString()
        : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data, error } = await admin
      .from('exams')
      .insert({
        teacher_uid: user.id,
        title,
        description,
        status: 'draft',
        duration_minutes: Math.max(1, Math.min(600, Math.round(durationMinutes))),
        opens_at: opensAt,
        closes_at: closesAt,
      })
      .select('id')
      .single();

    if (error || !data) {
      return new Response(JSON.stringify({ error: error?.message ?? 'Failed to create exam.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ examId: data.id }), {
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
