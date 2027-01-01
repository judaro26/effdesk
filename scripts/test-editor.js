// scripts/test-editor.js: THE MESSAGE EDITOR IN A REAL BROWSER: the toolbar and the typing shortcuts really format the text, and the text underneath comes out as message markers. Skipped when no browser is installed.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { check, done } from './lib/check.js';
let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch { console.log('skip: playwright is not installed'); process.exit(0); }
let browser; try { browser = await chromium.launch(); } catch { console.log('skip: no browser available'); process.exit(0); }
const read = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const page = await browser.newPage();
await page.setContent('<main><textarea id="t" aria-label="Message" placeholder="Write"></textarea></main>');
await page.addScriptTag({ content: read('js/format.js') }); await page.addScriptTag({ content: read('js/editor.js') });
await page.evaluate(() => { const t = document.getElementById('t'); t.parentNode.appendChild(EffEditor.enhance(document, t, { onImages(f) { window.__imgs = f.length; } })); });
const val = () => page.evaluate(() => document.getElementById('t').value);
if (process.env.DBG) page.on('console', m => console.log(m.text()));
const area = page.locator('[data-editor]'), clear = async () => { await page.evaluate(() => document.querySelector('.ed')._set('')); await area.click(); };
check('the editor has a toolbar with the full set of buttons', await page.locator('.ed-btn').count() >= 15 && await page.locator('select[data-cmd=h]').count() === 1);
check('the rich message editor enables browser spell-checking', await area.getAttribute('spellcheck') === 'true');
await area.click(); await page.keyboard.press('Control+B'); await page.keyboard.type('bold'); await page.keyboard.press('Control+B'); await page.keyboard.type(' plain ');
await page.keyboard.press('Control+I'); await page.keyboard.type('it'); await page.keyboard.press('Control+I');
check('Ctrl+B and Ctrl+I make **bold** and _italic_ text', /^\*\*bold\*\* plain _it_$/.test((await val()).trim()));
await clear(); await page.keyboard.type('hi'); await page.locator('[data-cmd=underline]').click(); await page.keyboard.type('under'); await page.locator('[data-cmd=underline]').click();
check('the underline button makes ++underlined++ text', /^hi\+\+under\+\+$/.test((await val()).trim()));
await clear(); await page.keyboard.type('above'); await page.keyboard.press('Enter'); await page.keyboard.type('---'); await page.keyboard.press('Enter'); await page.keyboard.type('below');
check('--- then Enter draws a line', await page.locator('.ed-area hr').count() === 1 && /above\n\n---\n\nbelow/.test(await val()));
await clear(); await page.keyboard.type('```'); await page.keyboard.type('a < b'); await page.keyboard.press('Enter'); await page.keyboard.type('c');
check('``` then Enter starts a code block that keeps its lines', await page.locator('.ed-area pre').count() === 1 && /```\na < b\nc\n```/.test(await val()));
await clear(); await page.keyboard.type('- '); await page.keyboard.type('one'); await page.keyboard.press('Enter'); await page.keyboard.type('two');
check('"- " starts a bulleted list', await page.locator('.ed-area ul li').count() === 2 && /^- one\n- two$/.test((await val()).trim()));
await clear(); await page.keyboard.type('# '); await page.keyboard.type('Title');
check('"# " starts a heading', /^# Title$/.test((await val()).trim()));
await clear(); await page.locator('[data-cmd=insertOrderedList]').click(); await page.keyboard.type('x'); await page.keyboard.press('Enter'); await page.keyboard.type('y');
check('the numbered list button numbers the lines', /^1\. x\n2\. y$/.test((await val()).trim()));
await clear(); await page.locator('[data-cmd=table]').click();
check('the table button adds a table', await page.locator('.ed-area table').count() === 1 && /\| Column 1 \| Column 2 \|/.test(await val()));
await clear(); await page.keyboard.type('see '); await page.locator('[data-cmd=link]').click(); await page.locator('.ed-link input').fill('example.com/x'); await page.keyboard.press('Enter');
check('the link button adds a link (https is added)', /\[https:\/\/example\.com\/x\]\(https:\/\/example\.com\/x\)/.test(await val()));
await clear(); await page.evaluate(() => { const a = document.querySelector('[data-editor]'); a.focus(); const dt = new DataTransfer(); dt.setData('text/html', '<table><tr><th>Item</th><th>Qty</th></tr><tr><td>Bolt</td><td>4</td></tr></table><script>1</script>'); dt.setData('text/plain', 'Item\tQty\nBolt\t4'); a.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
check('a pasted table stays a table and scripts are dropped', await page.locator('.ed-area table td').count() >= 2 && !(await page.locator('.ed-area script').count()) && /\| Bolt \| 4 \|/.test(await val()));
await clear(); await page.evaluate(() => { const a = document.querySelector('[data-editor]'); a.focus(); const dt = new DataTransfer(); dt.items.add(new File(['x'], 'p.png', { type: 'image/png' })); a.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
check('a pasted picture goes to the attachments, not into the text', await page.evaluate(() => window.__imgs) === 1);
await clear();
await page.evaluate(() => { const a = document.querySelector('.ed-area'); a.focus(); const dt = new DataTransfer(); dt.setData('text/plain', 'Title\t\t\nCategory\tItem\tQty\nLighting\tLED strip\t5\nLighting\tSwitch\t8\nPaint\t\t'); dt.setData('text/html', '<div><span>Category</span><span>Item</span><span>Qty</span></div>'); a.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
check('cells pasted as tab separated text become a table, even when the copied html has no table', await page.locator('.ed-area table').count() === 1 && await page.locator('.ed-area td, .ed-area th').count() >= 9 && /LED strip/.test(await page.locator('.ed-area table').innerText()));
await clear(); await page.evaluate(() => {
  const a = document.querySelector('.ed-area'); a.focus();
  const markdown = [
    '| **Category** | **Item** | **Link** |',
    '| ------------ | -------- | ---- |',
    '| Hardware | Cleaner | [Target](https://target.example/item?a=1&b=2) |',
    '| Paint | Drop cloth | [Amazon](https://amazon.example/item) |'
  ].join('\n');
  const dt = new DataTransfer();
  dt.setData('text/plain', markdown);
  dt.setData('text/html', '<div>' + markdown.split('\n').map(line => '<p>' + line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</p>').join('') + '</div>');
  a.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
});
check('a Markdown pipe table wins over wrapper HTML and pastes as real table cells with links', await page.locator('.ed-area table').count() === 1 && await page.locator('.ed-area table tbody tr').count() === 2 && await page.locator('.ed-area table a').count() === 2 && /Hardware/.test(await page.locator('.ed-area table').innerText()));
await clear(); await page.keyboard.type('---');
check('typing --- immediately inserts a horizontal rule without Enter', await page.locator('.ed-area hr').count() === 1 && /^---$/.test((await val()).trim()));
await clear(); await page.keyboard.type('```');
check('typing three backticks immediately opens a code block without Enter', await page.locator('.ed-area pre code').count() === 1 && (await page.locator('.ed-area pre').count()) === 1);
await page.addScriptTag({ content: read('js/article-editor.js') });
await page.evaluate(() => {
  document.body.innerHTML = '<main></main>';
  const rich = EffArticleEditor.create(document, { html: '', canSource: true, canImport: false, hideVideo: true, say() {}, upload: async () => '/img/00000000-0000-0000-0000-000000000000' });
  document.querySelector('main').appendChild(rich.el);
});
const articleArea = page.locator('[data-article-editor]'), clearArticle = async () => { await page.evaluate(() => { document.querySelector('[data-article-editor]').innerHTML = '<p><br></p>'; }); await articleArea.click(); };
check('the shared article editor exposes the rich toolbar and HTML source mode', await page.locator('.ae-bar .ed-btn').count() >= 20 && await page.locator('[data-cmd=source]').count() === 1);
check('the common formatting ribbon is visible while advanced formatting starts collapsed',
  await page.locator('.ae-primary-row [data-cmd=bold]').count() === 1 &&
  await page.locator('[data-cmd=more-tools]').getAttribute('aria-expanded') === 'false' &&
  await page.locator('.ae-more-tools').isHidden());
await page.locator('[data-cmd=more-tools]').click();
check('More expands advanced formatting controls without removing them',
  await page.locator('[data-cmd=more-tools]').getAttribute('aria-expanded') === 'true' &&
  await page.locator('[data-cmd=source]').isVisible() &&
  await page.locator('[data-cmd=fontName]').isVisible());
await page.locator('[data-cmd=more-tools]').click();
await clearArticle(); await page.keyboard.type('---');
check('the shared ticket composer converts --- immediately without Enter', await page.locator('[data-article-editor] hr').count() === 1);
await clearArticle(); await page.keyboard.type(String.fromCharCode(96).repeat(3));
check('the shared ticket composer opens a code block immediately without Enter', await page.locator('[data-article-editor] pre code').count() === 1);
await clearArticle(); await page.keyboard.type('---'); await page.keyboard.press('Enter');
check('the shared editor converts --- then Enter into a horizontal rule', await page.locator('[data-article-editor] hr').count() === 1);
await clearArticle(); await page.keyboard.type(String.fromCharCode(96).repeat(3)); await page.keyboard.press('Enter'); await page.keyboard.type('const x = 1;');
check('the shared editor converts a code fence then Enter into a code block', await page.locator('[data-article-editor] pre code').count() === 1 && /const x = 1;/.test(await page.locator('[data-article-editor] pre').innerText()));
await clearArticle(); await page.keyboard.type('#'); await page.keyboard.press('Space'); await page.keyboard.type('A heading');
check('the shared editor supports Markdown heading shortcuts', await page.locator('[data-article-editor] h2').count() === 1 && /A heading/.test(await page.locator('[data-article-editor] h2').innerText()));
await clearArticle(); await page.evaluate(() => {
  const a = document.querySelector('[data-article-editor]'); a.focus();
  const markdown = ['| **Category** | **Item** | **Link** |', '| ------------ | -------- | ---- |', '| Hardware | Cleaner | [Target](https://target.example/item) |'].join('\n');
  const dt = new DataTransfer(); dt.setData('text/plain', markdown);
  dt.setData('text/html', '<div>' + markdown.split('\n').map(x => '<p>' + x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</p>').join('') + '</div>');
  a.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
});
check('the shared editor converts pasted Markdown tables into editable tables and preserves links', await page.locator('[data-article-editor] table').count() === 1 && await page.locator('[data-article-editor] table a').count() === 1);
await browser.close(); done();
