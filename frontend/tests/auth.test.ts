import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  canAccessRoleRoute,
  resolveUserGate,
  validateAuthCredentials,
  validateDisplayName,
} from '../src/utils/authValidation';

const repoRoot = path.resolve(import.meta.dirname, '../..');

test('resolveUserGate routes unauthenticated, unverified, suspended, and active users accurately', () => {
  assert.equal(
    resolveUserGate({
      authReady: true,
      hasFirebaseUser: false,
      emailVerified: false,
      role: null,
      status: null,
    }),
    'unauthenticated'
  );

  assert.equal(
    resolveUserGate({
      authReady: true,
      hasFirebaseUser: true,
      emailVerified: false,
      role: 'student',
      status: 'active',
    }),
    'unverified'
  );

  assert.equal(
    resolveUserGate({
      authReady: true,
      hasFirebaseUser: true,
      emailVerified: true,
      role: 'admin',
      status: 'suspended',
    }),
    'suspended'
  );

  assert.equal(
    resolveUserGate({
      authReady: true,
      hasFirebaseUser: true,
      emailVerified: true,
      role: null,
      status: null,
    }),
    'needs_profile'
  );

  assert.equal(
    resolveUserGate({
      authReady: true,
      hasFirebaseUser: true,
      emailVerified: true,
      role: 'teacher',
      status: 'active',
    }),
    'active'
  );
});

test('canAccessRoleRoute enforces strict role separation', () => {
  assert.equal(canAccessRoleRoute('admin', 'active', 'admin'), true);
  assert.equal(canAccessRoleRoute('teacher', 'active', 'admin'), false);
  assert.equal(canAccessRoleRoute('student', 'active', 'admin'), false);
  assert.equal(canAccessRoleRoute('student', 'active', 'teacher'), false);
  assert.equal(canAccessRoleRoute('teacher', 'active', 'teacher'), true);
  assert.equal(canAccessRoleRoute('student', 'active', 'student'), true);
  assert.equal(canAccessRoleRoute('admin', 'suspended', 'admin'), false);
});

test('validateAuthCredentials and validateDisplayName reject invalid inputs', () => {
  assert.equal(validateAuthCredentials('bad-email', 'StrongPass1!').ok, false);
  assert.equal(validateAuthCredentials('student@example.test', 'short').ok, false);
  assert.equal(validateAuthCredentials('student@example.test', 'StrongPass1!').ok, true);

  assert.equal(validateDisplayName('  ').ok, false);
  assert.equal(validateDisplayName('X'.repeat(121)).ok, false);
  assert.equal(validateDisplayName('Jane Doe').ok, true);
});

test('Phase 1 frontend auth files contain no hardcoded admin emails or client-side role self-grants', () => {
  const authService = fs.readFileSync(
    path.join(repoRoot, 'frontend/src/services/authService.ts'),
    'utf8'
  );
  assert.doesNotMatch(authService, /@gmail\.com/i);
  assert.doesNotMatch(authService, /setDoc\s*\(/);
  assert.doesNotMatch(authService, /updateDoc\s*\(/);
});
