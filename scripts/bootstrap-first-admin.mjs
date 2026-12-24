#!/usr/bin/env node
/**
 * Local-only script to bootstrap the first administrator account in Supabase.
 * NEVER run from the browser app. Dry-run by default.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/bootstrap-first-admin.mjs --email <admin-email>
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/bootstrap-first-admin.mjs --email <admin-email> --apply --confirm=GRANT_FIRST_ADMIN
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require('../frontend/node_modules/@supabase/supabase-js');

const CONFIRM_TOKEN = 'GRANT_FIRST_ADMIN';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseArgs(argv) {
  const flags = {
    email: '',
    apply: false,
    confirm: '',
    allowAdditional: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') flags.apply = true;
    else if (arg === '--allow-additional') flags.allowAdditional = true;
    else if (arg.startsWith('--email=')) flags.email = arg.slice('--email='.length).trim();
    else if (arg === '--email' && argv[i + 1]) flags.email = argv[++i].trim();
    else if (arg.startsWith('--confirm=')) flags.confirm = arg.slice('--confirm='.length).trim();
    else if (arg === '--confirm' && argv[i + 1]) flags.confirm = argv[++i].trim();
  }

  return flags;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  if (!EMAIL_REGEX.test(flags.email)) {
    console.error('Provide a valid --email <admin-email>.');
    process.exit(1);
  }

  const supabaseUrl = process.env.SUPABASE_URL ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  if (!supabaseUrl || !serviceKey) {
    console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
    process.exit(1);
  }

  if (!flags.apply) {
    console.log(
      JSON.stringify(
        {
          mode: 'DRY_RUN',
          email: flags.email,
          note: `Re-run with --apply --confirm=${CONFIRM_TOKEN} to promote this user to admin.`,
        },
        null,
        2
      )
    );
    return;
  }

  if (flags.confirm !== CONFIRM_TOKEN) {
    console.error(`Missing or invalid --confirm=${CONFIRM_TOKEN}.`);
    process.exit(1);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (!flags.allowAdditional) {
    const { data: existingAdmins, error: adminErr } = await admin
      .from('users')
      .select('id, email')
      .eq('role', 'admin')
      .limit(1);
    if (adminErr) throw adminErr;
    if (existingAdmins && existingAdmins.length > 0) {
      console.error('An admin already exists. Pass --allow-additional to promote another.');
      process.exit(1);
    }
  }

  const { data: targetUser, error: userErr } = await admin
    .from('users')
    .select('id, email, role, status')
    .eq('email', flags.email.toLowerCase())
    .maybeSingle();

  if (userErr) throw userErr;
  if (!targetUser) {
    console.error(`User with email ${flags.email} not found in public.users.`);
    process.exit(1);
  }

  const { error: authErr } = await admin.auth.admin.updateUserById(targetUser.id, {
    app_metadata: { role: 'admin', status: 'active' },
  });
  if (authErr) throw authErr;

  const { error: updateErr } = await admin
    .from('users')
    .update({ role: 'admin', status: 'active', updated_at: new Date().toISOString() })
    .eq('id', targetUser.id);
  if (updateErr) throw updateErr;

  await admin.from('role_audit_logs').insert({
    target_uid: targetUser.id,
    actor_uid: targetUser.id,
    old_role: targetUser.role,
    new_role: 'admin',
    old_status: targetUser.status,
    new_status: 'active',
    reason: 'Bootstrap first admin via CLI script',
  });

  console.log(JSON.stringify({ ok: true, uid: targetUser.id, email: targetUser.email, role: 'admin' }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
