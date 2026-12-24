import { corsHeaders, createAdminClient } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Authentication required.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const admin = createAdminClient();
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) {
      return new Response(JSON.stringify({ error: 'Invalid token.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const user = data.user;
    if (!user.email_confirmed_at) {
      return new Response(JSON.stringify({ error: 'Email verification required.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json().catch(() => ({}));
    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim().length > 0
        ? body.displayName.trim().slice(0, 120)
        : (user.email?.split('@')[0] ?? 'Student').slice(0, 120);

    // Always initialize new users as student + active (ignore any client-supplied role/status)
    const { data: existing } = await admin
      .from('users')
      .select('role, status')
      .eq('id', user.id)
      .maybeSingle();

    const role = existing?.role ?? 'student';
    const status = existing?.status ?? 'active';

    await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { role, status },
    });

    await admin.from('users').upsert({
      id: user.id,
      email: user.email ?? '',
      display_name: displayName,
      role,
      status,
      updated_at: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ uid: user.id, role, status }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
