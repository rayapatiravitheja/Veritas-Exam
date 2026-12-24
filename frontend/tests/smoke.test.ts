import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const frontendRoot = path.resolve(import.meta.dirname, '..');

test('Phase 0 frontend index.html has no external CDN font or script requests', () => {
  const html = fs.readFileSync(path.join(frontendRoot, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com/i);
  assert.match(html, /<title>Veritas Exam<\/title>/);
});

test('Phase 0 frontend .env.example contains placeholders only and no reCAPTCHA config', () => {
  const envExample = fs.readFileSync(path.join(frontendRoot, '.env.example'), 'utf8');
  assert.doesNotMatch(envExample, /AIzaSy/);
  assert.match(envExample, /VITE_SUPABASE_URL/);
  assert.match(envExample, /VITE_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(envExample, /VITE_FIREBASE_APP_CHECK_SITE_KEY|VITE_FIREBASE_APP_CHECK_DEBUG_TOKEN/);
});
