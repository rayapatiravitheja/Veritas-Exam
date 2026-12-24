import { corsHeaders } from '../_shared/supabaseAdmin.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  return new Response(JSON.stringify({ serverTimeMs: Date.now() }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
