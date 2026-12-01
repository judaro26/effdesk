// Complete, tenant-scoped workspace snapshot. Credential-like columns and credential stores
// are deliberately excluded; file bytes are copied from the tenant's own blob prefix.
import { withOrg } from './db.js';
import { cleanName } from './attachments.js';
import { createZip } from './zip.js';

const OMIT_TABLES = /(?:integration|oauth|scim|api.?token|sso|webhook|secret|credential|workspace_export_job)/i;
const SECRET_COLUMN = /(secret|token|password|private.?key|credential|cipher|encrypt|authorization|api.?key|access.?key|refresh.?token|cookie|bearer|signing.?key|hmac)/i;
const stripSecrets = value => Array.isArray(value) ? value.map(stripSecrets) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([key]) => !SECRET_COLUMN.test(key)).map(([key, item]) => [key, stripSecrets(item)])) : value;
const json = value => Buffer.from(JSON.stringify(stripSecrets(value), (_, v) => typeof v === 'bigint' ? v.toString() : v, 2) + '\n', 'utf8');
const ident = value => '"' + String(value).replace(/"/g, '""') + '"';
const columnList = value => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {}
  }
  throw new Error('Workspace export received an invalid database column catalog.');
};

export async function collectWorkspaceExport(pool, store, orgId) {
  return withOrg(pool, orgId, async c => {
    const org = (await c.query('select id,name,slug,"createdAt",logo,metadata from "organization" where id=$1', [orgId])).rows[0];
    if (!org) return { ok: false, status: 404, error: 'Workspace not found.' };
    const entries = [];
    const manifest = {
      product: 'EffDesk',
      formatVersion: 1,
      exportedAt: new Date().toISOString(),
      workspace: { id: org.id, name: org.name, slug: org.slug },
      included: { tenantTables: [], attachments: 0, helpImages: 0 },
      omitted: { credentialStores: 'Tables with names indicating integration credentials, OAuth, SCIM, API tokens, SSO, webhooks, secrets, credentials, or export jobs are excluded.', credentialLikeColumns: 'Columns and nested JSON keys whose names indicate secrets, tokens, passwords, private keys, credentials, or encryption material are omitted.' }
    };

    const members = (await c.query(`select m.id,m.role,m."createdAt" as joined_at,u.id as user_id,u.name,u.email
      from member m join "user" u on u.id=m."userId"
      where m."organizationId"=$1 order by u.email`, [orgId])).rows;
    entries.push({ name: 'workspace/organization.json', data: json(org) });
    entries.push({ name: 'workspace/members.json', data: json(members) });

    const catalog = (await c.query(`select t.table_name,
        json_agg(col.column_name order by col.ordinal_position) as columns
      from information_schema.tables t
      join information_schema.columns col on col.table_schema=t.table_schema and col.table_name=t.table_name
      where t.table_schema='public' and t.table_type='BASE TABLE'
        and exists (select 1 from information_schema.columns tenant_col
          where tenant_col.table_schema=t.table_schema and tenant_col.table_name=t.table_name and tenant_col.column_name='org_id')
      group by t.table_name order by t.table_name`)).rows;

    for (const table of catalog) {
      if (OMIT_TABLES.test(table.table_name)) continue;
      const allColumns = columnList(table.columns);
      const columns = allColumns.filter(name => !SECRET_COLUMN.test(name));
      if (!columns.includes('org_id')) continue;
      const rows = (await c.query(`select ${columns.map(ident).join(',')} from ${ident(table.table_name)} where org_id=$1`, [orgId])).rows;
      entries.push({ name: `data/${table.table_name}.json`, data: json(rows) });
      manifest.included.tenantTables.push({ name: table.table_name, rows: rows.length, omittedColumns: allColumns.filter(name => SECRET_COLUMN.test(name)) });
    }

    const files = (await c.query('select id,filename,content_type,size from attachments where org_id=$1 order by created_at,id', [orgId])).rows;
    const missingFiles = [];
    for (const file of files) {
      const bytes = store ? await store.get(`${orgId}/${file.id}`) : null;
      if (!bytes) { missingFiles.push({ id: file.id, filename: file.filename, size: Number(file.size) }); continue; }
      entries.push({ name: `files/attachments/${String(file.id).replace(/[^a-zA-Z0-9_-]/g, '_')}/${cleanName(file.filename)}`, data: bytes });
      manifest.included.attachments++;
    }
    if (missingFiles.length) entries.push({ name: 'files/missing-attachments.json', data: json(missingFiles) });

    const images = (await c.query('select id,content_type,size from help_images where org_id=$1 order by id', [orgId])).rows;
    const missingImages = [];
    for (const img of images) {
      const bytes = store ? await store.get(`${orgId}/help/${img.id}`) : null;
      if (!bytes) { missingImages.push({ id: img.id, content_type: img.content_type, size: Number(img.size) }); continue; }
      entries.push({ name: `files/help-center-images/${String(img.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`, data: bytes });
      manifest.included.helpImages++;
    }
    if (missingImages.length) entries.push({ name: 'files/missing-help-images.json', data: json(missingImages) });

    entries.push({ name: 'workspace/manifest.json', data: json(manifest) });
    entries.push({ name: 'README.txt', data: Buffer.from(
      'EffDesk workspace export\n\nThis archive contains tenant-scoped workspace records and available stored file bytes.\nCredential stores and credential-like columns are intentionally excluded.\nSee workspace/manifest.json for coverage and any files unavailable in blob storage.\n', 'utf8') });
    return { ok: true, filename: `effdesk-${String(org.slug).replace(/[^a-z0-9-]/gi, '-')}-workspace-export.zip`, zip: createZip(entries) };
  });
}
