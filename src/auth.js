// src/auth.js: EFFDESK'S OWN SIGN-IN (Better Auth, self-hosted; users, sessions and organizations live in our Neon database, nothing is shared with any other product).
//   email + password (the address must be confirmed), password reset, two-factor (authenticator app), organizations with invitations.
//   Every person in an organization is an agent and uses a seat: inviting or adding one over the plan's limit is refused here (src/billing.js checkSeat).
import { betterAuth } from 'better-auth';
import { organization, twoFactor } from 'better-auth/plugins';
import { APIError } from 'better-auth/api';
import { PRODUCT } from './config.js';
import { checkSeat } from './billing.js';
import { ssoPlugin } from './sso.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { info as logInfo, error as logError } from './log.js';

// the company a person typed at registration, handed to the confirmation email that Better Auth sends in the middle of the sign-up call
export const signupContext = new AsyncLocalStorage();

// The same site answers on its apex (effdesk.com), www and app. addresses; sign-in from any of them is trusted. Anything else is refused.
export function siteOrigins(baseURL) {
  try { const u = new URL(baseURL); if (u.protocol !== 'https:') return []; const root = u.hostname.replace(/^(app|www)\./, ''); return [...new Set(['https://' + root, 'https://www.' + root, 'https://app.' + root])]; } catch { return []; }
}
// every address this site answers on, from the settings that name it (APP_URL, DESK_BASE_DOMAIN, COOKIE_DOMAIN, PORTAL_DOMAIN): the apex, www, app and, for the workspace domain, every workspace address. A wildcard does not match the apex itself, so the apex is listed on its own.
export function trustedFor(env = process.env, baseURL = '') {
  const roots = new Set(); const add = h => { h = String(h || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^[.*]+/, '').replace(/[/:].*$/, ''); if (h && h.includes('.')) roots.add(h.replace(/^(app|www)\./, '')); };
  [env.DESK_BASE_DOMAIN, env.COOKIE_DOMAIN, env.PORTAL_DOMAIN].forEach(add); try { const u = new URL(baseURL); if (u.protocol === 'https:') add(u.hostname); } catch { }
  const out = []; for (const r of roots) out.push('https://' + r, 'https://www.' + r, 'https://app.' + r, 'https://*.' + r);
  return out;
}
export function authOptions({ pool, mailer, secret = process.env.BETTER_AUTH_SECRET, baseURL = PRODUCT.appUrl, requireVerified = process.env.REQUIRE_EMAIL_VERIFICATION !== 'false', cookieDomain = process.env.COOKIE_DOMAIN || '' }) {
  const seatGuard = async orgId => { const s = await checkSeat(pool, orgId); if (!s.ok) throw new APIError('FORBIDDEN', { message: s.reason, code: 'SEATS_FULL' }); };
  return {
    appName: PRODUCT.name, baseURL, basePath: '/api/auth', secret, database: pool,
    emailAndPassword: { enabled: true, minPasswordLength: 10, maxPasswordLength: 128, requireEmailVerification: requireVerified, autoSignIn: !requireVerified, sendResetPassword: async ({ user, url }) => { await mailer.reset(user.email, url); } },
    emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true, sendVerificationEmail: async ({ user, token }) => { logInfo('signup_verification_callback', { stage: 'started' }); try { const row = (await pool.query('select company from pending_signups where user_id = $1', [user.id]).catch(() => ({ rows: [] }))).rows[0]; await mailer.verify(user.email, `${baseURL}/api/auth/verify-email?token=${encodeURIComponent(token)}&callbackURL=${encodeURIComponent('/welcome.html')}`, { company: (signupContext.getStore() && signupContext.getStore().company) || (row && row.company), name: String(user.name || '').split(' ')[0] }); logInfo('signup_verification_callback', { stage: 'sent' }); } catch (err) { logError('signup_verification_callback', { stage: 'failed', error: err }); throw err; } } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, cookieCache: { enabled: !!process.env.NETLIFY, maxAge: 60 } },
    advanced: { ipAddress: { ipAddressHeaders: ['x-nf-client-connection-ip', 'x-forwarded-for'] }, useSecureCookies: /^https:/.test(baseURL), defaultCookieAttributes: { sameSite: 'lax', httpOnly: true }, ...(cookieDomain ? { crossSubDomainCookies: { enabled: true, domain: cookieDomain } } : {}) },
    // with a cookie domain set (for example .effdesk.com) every workspace address (acme.effdesk.com) shares the one sign-in
    trustedOrigins: [...new Set([...siteOrigins(baseURL), ...trustedFor(process.env, baseURL)]), ...(process.env.DESK_BASE_DOMAIN ? ['https://*.' + process.env.DESK_BASE_DOMAIN.replace(/^\./, '')] : []), ...(cookieDomain ? ['https://*' + cookieDomain] : []), ...(process.env.ORIGIN_HOST ? ['https://' + process.env.ORIGIN_HOST] : [])],
    rateLimit: { enabled: true, window: 60, max: 60, storage: 'database', customRules: { '/sign-in/email': { window: 60, max: 8 }, '/sign-up/email': { window: 60, max: 5 }, '/request-password-reset': { window: 300, max: 5 } } },
    plugins: [
      ssoPlugin({ pool, env: { BETTER_AUTH_SECRET: secret }, baseURL }),
      twoFactor({ issuer: PRODUCT.name }),
      organization({
        allowUserToCreateOrganization: true, organizationLimit: 5, membershipLimit: 500, invitationExpiresIn: 60 * 60 * 24 * 7,
        // Invitation links alone must not let an unverified account claim a workspace seat.
        requireEmailVerificationOnInvitation: true,
        sendInvitationEmail: async data => { await mailer.invite(data.email, `${baseURL}/accept-invitation?id=${encodeURIComponent(data.id)}`, data.inviter.user.name || data.inviter.user.email, data.organization.name); },
        organizationHooks: {
          beforeCreateInvitation: async ({ invitation }) => { await seatGuard(invitation.organizationId); },
          beforeAddMember: async ({ member }) => { await seatGuard(member.organizationId); },
        },
      }),
    ],
  };
}
export const makeAuth = opts => betterAuth(authOptions(opts));
