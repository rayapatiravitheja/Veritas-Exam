#!/usr/bin/env node
/**
 * Deletes a student's Supabase Postgres records, Storage media, and Auth account,
 * then writes an anonymous receipt (SHA-256 hashed UID) to `data_deletion_logs`.
 *
 * Dry-run by default. Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/delete-student-data.mjs --uid=<UID> --ticket=<TICKET> [--confirm]
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require('../frontend/node_modules/@supabase/supabase-js');

const args = process.argv.slice(2);
const uid = args.find((a) => a.startsWith('--uid='))?.slice(6).trim() ?? '';
const ticket = args.find((a) => a.startsWith('--ticket='))?.slice(9).trim() ?? '';
const confirm = args.includes('--confirm');

if (!uid || !/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
  console.error('Provide a valid --uid=<UID>.');
  process.exit(1);
}
if (!ticket || ticket.length > 120) {
  console.error('Provide a valid --ticket=<TICKET> (1-120 chars).');
  process.exit(1);
}

const hashedUid = createHash('sha256').update(uid).digest('hex');

if (!confirm) {
  console.log(
    JSON.stringify(
      {
        mode: 'DRY_RUN',
        hashedUid,
        ticket,
        note: 'Re-run with --confirm to permanently delete user data and auth account.',
      },
      null,
      2
    )
  );
  process.exit(0);
}

const supabaseUrl = process.env.SUPABASE_URL ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
if (!supabaseUrl || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
  process.exit(1);
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  // 1. Delete Storage objects in id-photos and snapshots
  for (const bucket of ['id-photos', 'snapshots']) {
    const { data: files } = await admin.storage.from(bucket).list('', { limit: 1000 });
    const paths = (files ?? [])
      .map((f) => f.name)
      .filter((name) => name.includes(uid));
    if (paths.length > 0) {
      await admin.storage.from(bucket).remove(paths);
    }
  }

  // 2. Delete Auth user (cascades to public.users and related tables)
  const { error: delErr } = await admin.auth.admin.deleteUser(uid);
  if (delErr) throw delErr;

  // 3. Write anonymous deletion receipt
  const { error: logErr } = await admin.from('data_deletion_logs').insert({
    target_uid: hashedUid,
    ticket,
    actor: 'cli-script',
  });
  if (logErr) throw logErr;

  console.log(JSON.stringify({ ok: true, hashedUid, ticket }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
