// scripts/test-ticket-workspace-responsive.js: guards the final ticket CSS layer
// against the oversized side gutters and narrow-screen control collisions.
import { readFileSync } from 'node:fs';
import { check, done } from './lib/check.js';

const html = readFileSync(new URL('../public/desk.html', import.meta.url), 'utf8');
const polish = readFileSync(new URL('../public/css/desk-polish.css', import.meta.url), 'utf8');
const refresh = readFileSync(new URL('../public/css/desk-refresh.css', import.meta.url), 'utf8');
const desk = readFileSync(new URL('../public/js/desk.js', import.meta.url), 'utf8');

const polishLink = html.indexOf('desk-polish.css');
const refreshLink = html.indexOf('desk-refresh.css');
check('the final desk refresh stylesheet loads after the layout polish stylesheet',
  polishLink >= 0 && refreshLink > polishLink);

check('ticket side columns use narrower desktop widths and leave the center flexible',
  refresh.includes('grid-template-columns:minmax(220px,252px) minmax(0,1fr) minmax(220px,260px)'));

check('the final agent-focus layer narrows both side panels to maximize the conversation',
  refresh.includes('grid-template-columns:minmax(204px,216px) minmax(0,1fr) minmax(208px,224px)'));

check('the outer desk, ticket columns and message thread do not reserve artificial scrollbar gutters',
  refresh.includes('.deskapp main#main{scrollbar-gutter:auto}') &&
  refresh.includes('.deskapp .ticket .col,') &&
  refresh.includes('.deskapp .ticket .thread{scrollbar-gutter:auto}'));

check('wide desktop header uses a dedicated toolbar grid instead of absolute positioning',
  refresh.includes('@media(min-width:1501px)') &&
  refresh.includes('grid-template-columns:minmax(200px,.75fr) minmax(650px,1.6fr)') &&
  refresh.includes('position:static!important;grid-column:2'));

check('the conversation messages use more width with tighter spacing',
  refresh.includes('padding:14px clamp(14px,1.4vw,22px)') &&
  refresh.includes('max-width:min(920px,90%)'));

check('the reply composer starts with a viewport-adaptive writing area',
  desk.includes("root.matchMedia('(max-width: 760px)').matches ? 180") &&
  desk.includes('Math.min(260, Math.round((root.innerHeight || 900) * 0.24))'));

check('the desktop global navigation band is shorter without changing mobile sticky navigation',
  refresh.includes('@media(min-width:1001px)') &&
  refresh.includes('height:56px;min-height:56px;max-height:56px') &&
  refresh.includes('.deskapp .top #q{') &&
  refresh.includes('height:34px;min-height:34px'));

check('requester message cards use smaller padding and typography while agent replies stay unchanged',
  refresh.includes('.deskapp .ticket .msg-row.in .msg-b.requester{') &&
  refresh.includes('padding:9px 12px') &&
  refresh.includes('.deskapp .ticket .msg-row.in .msg-b.requester .mt{') &&
  refresh.includes('font-size:12px;line-height:1.5') &&
  !refresh.includes('.deskapp .ticket .msg-row.in .msg-b.agent{'));

check('inbound email HTML scales headings and paragraph spacing without removing formatting',
  refresh.includes('.deskapp .ticket .msg-row.in .msg-b.requester .email-html h1{') &&
  refresh.includes('font-size:22px!important') &&
  refresh.includes('.deskapp .ticket .msg-row.in .msg-b.requester .email-html p{') &&
  refresh.includes('margin-top:.42em!important'));

check('reply modes and AI drafting actions share one compact composer heading',
  desk.includes("class: 'compose-head'") &&
  desk.includes("class: 'modes', role: 'tablist'") &&
  desk.includes('            aiBar),'));

check('conversation summarize and print options are nested in the header toolbar',
  desk.includes('hdrTools.appendChild(tools)') &&
  !desk.includes('        tools,\n        permanentNotice'));

const centerStart = desk.indexOf("var center = el('section', { class: 'col conv' }");
const centerEnd = desk.indexOf('// right column: requester', centerStart);
const centerMarkup = centerStart >= 0 && centerEnd > centerStart ? desk.slice(centerStart, centerEnd) : '';
check('the conversation header consolidation renders a permanently-closed notice only once',
  (centerMarkup.match(/permanentNotice/g) || []).length === 1);

check('the formatting ribbon exposes common tools and keeps specialist controls in a collapsed More panel',
  readFileSync(new URL('../public/js/article-editor.js', import.meta.url), 'utf8').includes("class: 'ae-row ae-primary-row'") &&
  readFileSync(new URL('../public/js/article-editor.js', import.meta.url), 'utf8').includes("class: 'ae-more-tools', hidden: 'hidden'") &&
  readFileSync(new URL('../public/js/article-editor.js', import.meta.url), 'utf8').includes("'aria-expanded': 'false'"));

check('the ticket composer keeps primary controls on one compact row and advanced options expandable',
  refresh.includes('.deskapp .ticket .compose .ae-primary-row') &&
  refresh.includes('.deskapp .ticket .compose .ae-more-tools[hidden]{display:none!important}') &&
  refresh.includes('.deskapp .ticket .compose-head .aibar'));

check('conversation summary and export-note controls share the header instead of occupying a separate history row',
  refresh.includes('.deskapp .ticket .conv>.ch .chtools>.ctools') &&
  refresh.includes('grid-column:1/-1;grid-row:2'));

check('desktop conversation header keeps search, history, export and summary actions on one compact row',
  refresh.includes('@media(min-width:1181px)') &&
  refresh.includes('grid-template-columns:minmax(300px,1fr) 27px 27px 128px minmax(180px,max-content)') &&
  refresh.includes('grid-column:5;grid-row:1'));

check('table-only formatting controls are actually hidden until a table cell is selected',
  refresh.includes('.deskapp .ticket .compose .ae-tools[hidden]{display:none!important}'));

check('reply mode and AI controls use compact 25px controls and reduced composer padding',
  refresh.includes('.deskapp .ticket .compose{') &&
  refresh.includes('padding:4px 9px 6px') &&
  refresh.includes('min-height:25px;height:25px'));

check('the primary editor ribbon uses compact controls without showing an unused table-actions row',
  refresh.includes('.deskapp .ticket .compose .ae-primary-row .ed-btn{') &&
  refresh.includes('min-width:26px;min-height:25px;height:25px') &&
  refresh.includes('.deskapp .ticket .compose .ae-tools[hidden]{display:none!important}'));

check('the article editor toolbar wraps without creating a horizontal overflow strip',
  refresh.includes('.deskapp .ticket .compose .ae-bar{') &&
  refresh.includes('display:grid;grid-template-columns:minmax(0,1fr);gap:3px;') &&
  refresh.includes('.deskapp .ticket .compose .ae-row{') &&
  refresh.includes('flex-wrap:wrap'));

check('ticket columns no longer reserve stable empty scrollbar gutters',
  refresh.includes('.deskapp .ticket .col{scrollbar-gutter:auto}'));

check('tablet layout reflows requester context below the two primary columns',
  refresh.includes('@media(max-width:1180px)') &&
  refresh.includes('grid-template-columns:minmax(200px,230px) minmax(0,1fr)') &&
  refresh.includes('grid-column:1/-1;display:grid'));

check('narrow desktop layout further reduces the properties rail',
  refresh.includes('@media(max-width:900px)') &&
  refresh.includes('grid-template-columns:minmax(190px,210px) minmax(0,1fr)'));

check('phone layout stacks the conversation and side panels without internal gutter tracks',
  refresh.includes('@media(max-width:760px)') &&
  refresh.includes('display:flex;flex-direction:column;width:100%;height:auto;min-height:0;overflow:visible') &&
  refresh.includes('scrollbar-gutter:auto'));

check('phone layout explicitly puts the conversation before properties and requester context',
  refresh.includes('.deskapp .ticket>.conv{order:0;min-height:0}') &&
  refresh.includes('.deskapp .ticket>.props{order:1;display:grid;') &&
  refresh.includes('.deskapp .ticket>.info{order:2;display:grid;'));

check('conversation header toolbar leaves absolute positioning before controls get cramped',
  refresh.includes('@media(max-width:1500px)') &&
  refresh.includes('position:static!important;order:5'));

check('conversation search and date filters use a constrained responsive grid',
  refresh.includes('grid-template-columns:minmax(0,1fr) minmax(112px,132px) minmax(112px,132px) 36px'));

check('reply tabs, AI controls, action buttons and editor rows can wrap',
  refresh.includes('.deskapp .ticket .compose .modes,') &&
  refresh.includes('.deskapp .ticket .compose .aibar,') &&
  refresh.includes('.deskapp .ticket .compose .cbar{') &&
  refresh.includes('.deskapp .ticket .compose .ae-row{display:flex;flex-wrap:wrap;gap:6px}'));

check('ticket layout cache keys were bumped so clients receive the corrected CSS',
  html.includes('desk-polish.css?v=ticket-workspace-density-20261231') &&
  html.includes('desk-refresh.css?v=inbound-message-topbar-density-20270101') &&
  !html.includes('desk-refresh.css?v=reports-analytics-refresh-20261203'));

check('the shared editor script cache key is bumped for the Safari shortcut handler',
  html.includes('article-editor.js?v=safari-keyup-shortcuts-20270101') &&
  !html.includes('article-editor.js?v=compact-toolbar-20270101'));

done();
