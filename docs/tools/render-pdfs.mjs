// Rebuilds docs/pdf/*.pdf from docs/0*.md, with the Mermaid diagrams drawn in.
//
// Needs: pandoc on the PATH, Microsoft Edge, and `npm install` in this folder.
// Run:   cd docs/tools && npm install && npm run pdf
//
// Steps: pandoc turns each Markdown file into HTML; headless Edge loads it with
// mermaid.js, waits for every diagram, checks none failed, and prints to PDF.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './cdp.mjs';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, '..');
const outDir = path.join(docs, 'pdf');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'campusfix-pdf-'));
const MERMAID = fs.readFileSync(require.resolve('mermaid/dist/mermaid.min.js'), 'utf8');
fs.writeFileSync(path.join(work, 'mermaid.min.js'), MERMAID);

const CSS = `
  @page { size: Letter; margin: 16mm 14mm 18mm; }
  body { font-family: "Segoe UI", Inter, Arial, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #121212; }
  h1 { color: #005030; font-size: 21pt; border-bottom: 3px solid #FFB81C; padding-bottom: 4px; margin-top: 0; }
  h2 { color: #005030; font-size: 15pt; margin-top: 22px; border-bottom: 1px solid #ddd; padding-bottom: 2px; break-after: avoid; }
  h3 { color: #005030; font-size: 12.5pt; break-after: avoid; }
  h4 { font-size: 11pt; break-after: avoid; }
  a { color: #005030; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9pt; }
  th, td { border: 1px solid #ccc; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background: #F2EEE8; }
  tr { break-inside: avoid; }
  code { font-family: Consolas, monospace; font-size: 9pt; background: #f4f4f4; padding: 0 2px; }
  pre:not(.mermaid) { background: #f6f6f6; padding: 8px; font-size: 8.5pt; white-space: pre-wrap; border-radius: 4px; }
  pre.mermaid { text-align: center; break-inside: avoid; margin: 10px 0; background: none; }
  pre.mermaid svg { max-width: 100% !important; max-height: 205mm; height: auto; }
  .keep { break-inside: avoid; }
  blockquote { border-left: 4px solid #FFB81C; margin: 8px 0; padding: 2px 12px; color: #444; }
  hr { border: 0; border-top: 1px solid #ddd; }
`;

const files = fs.readdirSync(docs).filter(f => /^0\d_.*\.md$/.test(f)).sort();
const browser = await launch({ port: 9335, profile: path.join(work, 'edge') });
const page = await browser.newPage({ width: 1100, height: 1400 });
let failures = 0;
try {
  for (const file of files) {
    const body = execFileSync('pandoc', ['-f', 'gfm', '-t', 'html5', path.join(docs, file)], { encoding: 'utf8', maxBuffer: 64e6 })
      // pandoc writes ```mermaid as <pre class="mermaid"><code>…</code></pre>; mermaid wants the bare text.
      .replace(/<pre class="mermaid"><code>([\s\S]*?)<\/code><\/pre>/g, '<pre class="mermaid">$1</pre>')
      // Keep the headings just above a diagram on the same page as the diagram.
      .replace(/((?:<h[2-4][^>]*>(?:(?!<h[1-6]|<\/h[1-6]>)[\s\S])*<\/h[2-4]>\s*)+)(<pre class="mermaid">[\s\S]*?<\/pre>)/g,
        '<div class="keep">$1$2</div>');
    const title = (body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, file])[1].replace(/<[^>]+>/g, '');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>${CSS}</style>
      <script src="mermaid.min.js"></script></head><body>${body}
      <script>
        mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose',
          flowchart: { useMaxWidth: true }, sequence: { useMaxWidth: true }, er: { useMaxWidth: true } });
        window.__done = mermaid.run({ querySelector: 'pre.mermaid' })
          .then(() => 'ok').catch(e => 'error: ' + e.message);
      </script></body></html>`;
    const htmlFile = path.join(work, file.replace(/\.md$/, '.html'));
    fs.writeFileSync(htmlFile, html);
    await page.goto(pathToFileURL(htmlFile).href);
    const status = await page.eval('window.__done');
    const bad = await page.eval(`[...document.querySelectorAll('pre.mermaid')].filter(p => !p.querySelector('svg') || /Syntax error|Parse error/i.test(p.textContent)).length`);
    const count = await page.eval(`document.querySelectorAll('pre.mermaid svg').length`);
    if (status !== 'ok' || bad) failures++;
    console.log(`${file}: ${count} diagrams, ${bad} failed, ${status}`);
    await page.pdf(path.join(outDir, file.replace(/\.md$/, '.pdf')), {
      preferCSSPageSize: true,
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `<div style="font-size:7.5pt;color:#666;width:100%;padding:0 14mm;display:flex;justify-content:space-between;">
        <span>CampusFix · CS 4800 Fall 2026 · Release 1.0.0</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    });
  }
} finally {
  await browser.close();
  await new Promise(r => setTimeout(r, 1500)); // let Edge release its profile folder
  try { fs.rmSync(work, { recursive: true, force: true }); } catch { /* temp folder; the OS cleans it */ }
}
if (failures) {
  console.error(`${failures} document(s) had diagram errors.`);
  process.exit(1);
}
