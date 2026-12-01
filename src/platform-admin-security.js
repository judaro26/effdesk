// src/platform-admin-security.js
// Central authorization gate for every platform-owner endpoint.
// MFA state is read from the database on each request so a stale session cache
// cannot keep privileged access after two-factor authentication is disabled.
import { platformAdmins } from './config.js';

export async function platformAdminAccess(pool, user) {
  if (!user) return { ok: false, status: 401, code: 'AUTH_REQUIRED', error: 'Sign in first.' };
  const email = String(user.email || '').trim().toLowerCase();
  if (user.emailVerified !== true || !platformAdmins().includes(email)) {
    return { ok: false, status: 403, code: 'PLATFORM_ADMIN_ONLY', error: 'Only a verified platform owner can access this area.' };
  }
  const result = await pool.query('select "twoFactorEnabled" from "user" where id = $1 limit 1', [String(user.id || '')]);
  if (result.rows[0]?.twoFactorEnabled !== true) {
    return {
      ok: false,
      status: 403,
      code: 'PLATFORM_ADMIN_MFA_REQUIRED',
      error: 'Two-factor authentication is required for platform administration. Enable an authenticator app in your account Security settings, then sign in again.'
    };
  }
  return { ok: true };
}
