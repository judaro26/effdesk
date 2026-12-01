// netlify/functions/workspace-export.mjs: authenticated binary ZIP export of a complete workspace.
import { logged, captureConsole } from '../../src/log.js';
captureConsole();
import { context } from '../../src/context.js';
import { workspaceExport } from '../../src/handlers.js';
export default logged('workspace-export', async req => workspaceExport(req, context()));
export const config = { path: '/api/workspace-export' };
