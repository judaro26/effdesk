// scripts/test-article-editor-shortcuts.js: the actual ticket composer uses
// EffArticleEditor, so verify immediate Markdown transformations there. Events
// intentionally omit InputEvent.data/inputType to cover Safari-style paths.
import { JSDOM } from 'jsdom';
import { check, done } from './lib/check.js';

const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', {
  url: 'https://effdesk.test/',
  pretendToBeVisual: true
});
globalThis.window = dom.window;
const { document } = dom.window;
await import('../public/js/article-editor.js');

const editor = window.EffArticleEditor.create(document, {
  html: '', canSource: true, canImport: true, hideVideo: true, say() {}
});
document.querySelector('main').appendChild(editor.el);
const area = editor.area;
const tableTools = editor.el.querySelector('[data-table-tools]');
check('table-only formatting controls start hidden when the caret is outside a table',
  !!tableTools && tableTools.hasAttribute('hidden'));
const moreButton = editor.el.querySelector('[data-cmd="more-tools"]');
const morePanel = editor.el.querySelector('.ae-more-tools');
check('the primary formatting ribbon keeps common actions visible and advanced tools collapsed by default',
  !!editor.el.querySelector('.ae-primary-row [data-cmd="bold"]') &&
  !!moreButton && moreButton.getAttribute('aria-expanded') === 'false' &&
  morePanel.hasAttribute('hidden'));
moreButton.click();
check('the More menu exposes font, source and PDF tools and updates its accessible state',
  moreButton.getAttribute('aria-expanded') === 'true' && !morePanel.hasAttribute('hidden') &&
  !!morePanel.querySelector('[data-cmd="fontName"]') &&
  !!morePanel.querySelector('[data-cmd="source"]') &&
  !!morePanel.querySelector('[data-cmd="pdf"]'));
moreButton.click();
check('the More menu can be collapsed again',
  moreButton.getAttribute('aria-expanded') === 'false' && morePanel.hasAttribute('hidden'));
const selection = window.getSelection();
const sampleTable = document.createElement('table');
const sampleRow = document.createElement('tr');
const sampleCell = document.createElement('td');
sampleCell.textContent = 'cell';
sampleRow.appendChild(sampleCell); sampleTable.appendChild(sampleRow); area.replaceChildren(sampleTable);
area.focus();
const cellRange = document.createRange(); cellRange.selectNodeContents(sampleCell); cellRange.collapse(false);
selection.removeAllRanges(); selection.addRange(cellRange);
area.dispatchEvent(new window.Event('keyup', { bubbles: true }));
check('table editing controls appear when the caret enters a table cell',
  !tableTools.hasAttribute('hidden'));
editor.setHtml('');
check('table editing controls hide again after leaving the table',
  tableTools.hasAttribute('hidden'));

function reset() {
  editor.setHtml('');
  area.focus();
  const paragraph = area.querySelector('p');
  const range = document.createRange();
  range.selectNodeContents(paragraph);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}
function typeWithoutInputMetadata(text) {
  for (const character of text) {
    const range = selection.getRangeAt(0);
    const node = document.createTextNode(character);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    // Safari does not consistently populate data/inputType on input events.
    area.dispatchEvent(new window.Event('input', { bubbles: true }));
  }
}

function typeWithKeyupFallback(text) {
  for (const character of text) {
    const range = selection.getRangeAt(0);
    const node = document.createTextNode(character);
    range.insertNode(node);
    range.setStartAfter(node);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    // Simulate WebKit's post-edit caret becoming reliable on keyup rather
    // than relying on InputEvent.data or InputEvent.inputType.
    area.dispatchEvent(new window.KeyboardEvent('keyup', { key: character, bubbles: true }));
  }
}

reset();
typeWithoutInputMetadata('---');
check('typing --- immediately inserts a horizontal rule in the actual ticket composer',
  area.querySelectorAll('hr').length === 1 && area.querySelectorAll('p').length === 1);

reset();
typeWithoutInputMetadata('```');
check('typing three backticks immediately opens a code block in the actual ticket composer',
  area.querySelectorAll('pre code').length === 1 && area.querySelectorAll('pre').length === 1);

reset();
typeWithoutInputMetadata('___');
check('typing ___ immediately inserts a horizontal rule',
  area.querySelectorAll('hr').length === 1);

reset();
typeWithoutInputMetadata('***');
check('typing *** immediately inserts a horizontal rule',
  area.querySelectorAll('hr').length === 1);

reset();
  /<hr\s*\/?\s*>/i.test(persistedHtml) && !/---/.test(persistedHtml));
area.addEventListener('input', function () { persistedHtml = editor.getHtml(); });
typeWithKeyupFallback('---');
check('keyup fallback transforms --- even when no input event is delivered',
  area.querySelectorAll('hr').length === 1);

check('shortcut transformation dispatches input after conversion so the ticket draft stores rich HTML',
  /<hr\\s*\\/?\s*>/i.test(persistedHtml) && !/---/.test(persistedHtml));

reset();
typeWithKeyupFallback('```');
check('keyup fallback opens a code block without an input event',
  area.querySelectorAll('pre code').length === 1);

reset();
const directText = document.createTextNode('');
area.replaceChildren(directText);
area.focus();
for (const character of '---') {
  directText.appendData(character);
  const directRange = document.createRange();
  directRange.setStart(directText, directText.length); directRange.collapse(true);
  selection.removeAllRanges(); selection.addRange(directRange);
  area.dispatchEvent(new window.KeyboardEvent('keyup', { key: character, bubbles: true }));
}
check('a direct text node under the contenteditable root is normalized and converted',
  area.querySelectorAll('hr').length === 1);

reset();
const rootText = document.createTextNode('---');
area.replaceChildren(rootText);
area.focus();
const rootRange = document.createRange();
rootRange.setStart(area, 1); rootRange.collapse(true);
selection.removeAllRanges(); selection.addRange(rootRange);
area.dispatchEvent(new window.KeyboardEvent('keyup', { key: '-', bubbles: true }));
check('a root-level Safari caret offset resolves the previous text node and converts the marker',
  area.querySelectorAll('hr').length === 1);

reset();
typeWithoutInputMetadata('not --- a divider');
check('ordinary text containing --- is not converted',
  area.querySelectorAll('hr').length === 0 && area.textContent === 'not --- a divider');

reset();
const list = document.createElement('ul'), item = document.createElement('li');
item.textContent = '---'; list.appendChild(item); area.replaceChildren(list);
area.focus();
const listRange = document.createRange(); listRange.selectNodeContents(item); listRange.collapse(false);
selection.removeAllRanges(); selection.addRange(listRange);
area.dispatchEvent(new window.Event('input', { bubbles: true }));
check('marker text inside a list item is left unchanged',
  area.querySelectorAll('li').length === 1 && area.querySelectorAll('hr').length === 0);

reset();
const p = area.querySelector('p'); p.textContent = '---';
const enterRange = document.createRange(); enterRange.selectNodeContents(p); enterRange.collapse(false);
selection.removeAllRanges(); selection.addRange(enterRange);
area.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
check('the existing Enter fallback still converts --- into a horizontal rule',
  area.querySelectorAll('hr').length === 1);

dom.window.close();
delete globalThis.window;
done();
