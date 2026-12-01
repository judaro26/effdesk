// scripts/test-platform-admin-security.js
import { check, done } from './lib/check.js';
import { platformAdminAccess } from '../src/platform-admin-security.js';

process.env.PLATFORM_ADMIN_EMAILS = 'owner@example.test, second@example.test';
const user = { id: 'user-1', email: 'owner@example.test', emailVerified: true };
const poolFor = enabled => ({ query: async (sql, args) => {
  check(sql.includes('"twoFactorEnabled"') && args[0] === 'user-1', 'MFA gate reads the current user security flag');
  return { rows: [{ twoFactorEnabled: enabled }] };
} });

let r = await platformAdminAccess(poolFor(true), user);
check(r.ok === true, 'verified allowlisted platform owner with MFA is allowed');

r = await platformAdminAccess(poolFor(false), user);
check(r.ok === false && r.status === 403 && r.code === 'PLATFORM_ADMIN_MFA_REQUIRED', 'platform owner without MFA is denied with actionable code');

r = await platformAdminAccess(poolFor(null), user);
check(r.ok === false && r.code === 'PLATFORM_ADMIN_MFA_REQUIRED', 'missing MFA state fails closed');

r = await platformAdminAccess(poolFor(true), { ...user, emailVerified: false });
check(r.ok === false && r.code === 'PLATFORM_ADMIN_ONLY', 'unverified platform owner is denied before querying MFA');

r = await platformAdminAccess(poolFor(true), { ...user, email: 'intruder@example.test' });
check(r.ok === false && r.code === 'PLATFORM_ADMIN_ONLY', 'non-allowlisted user is denied before querying MFA');

r = await platformAdminAccess(poolFor(true), null);
check(r.ok === false && r.status === 401, 'missing user is denied');

done();
