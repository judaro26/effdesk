// scripts/test-platform-admin-security.js
import { check, done } from './lib/check.js';
import { platformAdminAccess } from '../src/platform-admin-security.js';

process.env.PLATFORM_ADMIN_EMAILS = 'owner@example.test, second@example.test';
const user = { id: 'user-1', email: 'owner@example.test', emailVerified: true };
const poolFor = enabled => ({ query: async (sql, args) => {
  check('MFA gate reads the current user security flag', sql.includes('"twoFactorEnabled"') && args[0] === 'user-1');
  return { rows: [{ twoFactorEnabled: enabled }] };
} });

let r = await platformAdminAccess(poolFor(true), user);
check('verified allowlisted platform owner with MFA is allowed', r.ok === true);

r = await platformAdminAccess(poolFor(false), user);
check('platform owner without MFA is denied with actionable code', r.ok === false && r.status === 403 && r.code === 'PLATFORM_ADMIN_MFA_REQUIRED');

r = await platformAdminAccess(poolFor(null), user);
check('missing MFA state fails closed', r.ok === false && r.code === 'PLATFORM_ADMIN_MFA_REQUIRED');

r = await platformAdminAccess(poolFor(true), { ...user, emailVerified: false });
check('unverified platform owner is denied before querying MFA', r.ok === false && r.code === 'PLATFORM_ADMIN_ONLY');

r = await platformAdminAccess(poolFor(true), { ...user, email: 'intruder@example.test' });
check('non-allowlisted user is denied before querying MFA', r.ok === false && r.code === 'PLATFORM_ADMIN_ONLY');

r = await platformAdminAccess(poolFor(true), null);
check('missing user is denied', r.ok === false && r.status === 401);

done();
