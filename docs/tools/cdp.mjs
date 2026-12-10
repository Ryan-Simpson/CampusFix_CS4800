// Minimal Chrome DevTools Protocol driver for headless Edge (Node 22+ has WebSocket built in).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ port = 9333, profile }) {
  fs.rmSync(profile, { recursive: true, force: true });
  const proc = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars',
    '--force-color-profile=srgb', 'about:blank',
  ], { stdio: 'ignore' });
  let info;
  for (let i = 0; i < 50; i++) {
    try { info = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(200); }
  }
  if (!info) throw new Error('Edge did not start');
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else {
      for (const fn of listeners) fn(msg);
    }
  };
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });

  async function newPage({ width = 1280, height = 900, mobile = false, scale = 1 } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext', {});
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => send(m, p, sessionId);
    await s('Page.enable');
    await s('Runtime.enable');
    await s('DOM.enable');
    const consoleErrors = [];
    listeners.add(msg => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map(a => a.value ?? a.description).join(' '));
    });
    await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });

    const page = {
      consoleErrors,
      send: s,
      async eval(expression) {
        const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error('eval failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n' + expression.slice(0, 200));
        return r.result.value;
      },
      async goto(url) {
        await s('Page.navigate', { url });
        await page.waitFor('document.readyState === "complete"');
        await sleep(300);
      },
      async waitFor(expression, timeout = 15000) {
        const end = Date.now() + timeout;
        while (Date.now() < end) {
          try { if (await page.eval(`Boolean(${expression})`)) return true; } catch { /* page loading */ }
          await sleep(150);
        }
        throw new Error('Timed out waiting for: ' + expression);
      },
      async setFile(selector, file) {
        const { root } = await s('DOM.getDocument', {});
        const { nodeId } = await s('DOM.querySelector', { nodeId: root.nodeId, selector });
        await s('DOM.setFileInputFiles', { nodeId, files: [path.resolve(file)] });
      },
      async screenshot(file, { fullPage = false } = {}) {
        let clip;
        if (fullPage) {
          const h = await page.eval('Math.ceil(document.documentElement.scrollHeight)');
          await s('Emulation.setDeviceMetricsOverride', { width, height: Math.min(h, 6000), deviceScaleFactor: scale, mobile });
          await sleep(250);
        }
        const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, ...(clip ? { clip } : {}) });
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
        if (fullPage) await s('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
      },
      async pdf(file, opts = {}) {
        const { data } = await s('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...opts });
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
      },
    };
    return page;
  }

  async function close() {
    try { await send('Browser.close'); } catch { /* already closed */ }
    ws.close();
    proc.kill();
  }
  return { newPage, close };
}

export { sleep };
