import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../public/js/desk.js', import.meta.url), 'utf8');
const start = source.indexOf('var downloadWorkspaceZip = function () {');
const end = source.indexOf('\n    };', start);
assert.ok(start >= 0 && end > start, 'workspace ZIP download handler exists');
const handler = source.slice(start, end);
const stateUpdate = handler.indexOf("updateWorkspaceExportUi('Preparing your workspace ZIP on the server…'");
const firstDraw = handler.indexOf('draw();');
assert.ok(stateUpdate >= 0 && firstDraw > stateUpdate, 'the export status phase is set before the first redraw so the panel is rendered immediately');
console.log('Workspace export UI: progress panel is initialized before the first redraw.');
