// Global requester/API abuse blocks. Only trusted server paths query this table.
export const normalizeRequesterEmail = value => String(value || '').trim().toLowerCase().slice(0, 254);
export async function requesterEmailBlocked(pool, email) {
 const normalized = normalizeRequesterEmail(email);
 if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(normalized)) return false;
 const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
 const r = await pool.query(`select 1 from platform_request_blocks where revoked_at is null and (expires_at is null or expires_at > now()) and ((kind='email' and value=$1) or (kind='domain' and value=$2)) limit 1`,[normalized,domain]);
 return r.rowCount > 0;
}
