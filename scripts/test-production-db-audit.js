import { check, done } from './lib/check.js';
import { isSafeProductionAuditUrl } from './lib/production-db-audit.js';
check('accepts credentialed pooled Neon production URL', isSafeProductionAuditUrl('postgresql://audit_user:secret@ep-prod-pooler.us-east-2.aws.neon.tech/effdesk?sslmode=require'));
check('rejects staging database', !isSafeProductionAuditUrl('postgresql://audit_user:secret@ep-prod-pooler.us-east-2.aws.neon.tech/effdesk_staging'));
check('rejects test, development, and sandbox databases', !isSafeProductionAuditUrl('postgres://a:p@ep-prod-pooler.neon.tech/effdesk_test') && !isSafeProductionAuditUrl('postgres://a:p@ep-prod-pooler.neon.tech/dev_effdesk') && !isSafeProductionAuditUrl('postgres://a:p@ep-prod-pooler.neon.tech/sandbox'));
check('rejects non-Neon and non-pooled hosts', !isSafeProductionAuditUrl('postgres://a:p@db.example.com/effdesk') && !isSafeProductionAuditUrl('postgres://a:p@ep-prod.neon.tech/effdesk'));
check('rejects missing credentials and disabled SSL', !isSafeProductionAuditUrl('postgres://ep-prod-pooler.neon.tech/effdesk') && !isSafeProductionAuditUrl('postgres://a:p@ep-prod-pooler.neon.tech/effdesk?sslmode=disable'));
done();
