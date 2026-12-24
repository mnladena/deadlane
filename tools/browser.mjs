// Minimal Chrome DevTools Protocol client, so browser checks need no extra dependency.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(p => p && existsSync(p));

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openPhone(url) {
  const profile = mkdtempSync(join(tmpdir(), 'deadlane-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--mute-audio', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((ok, fail) => {
    let out = '';
    proc.stderr.on('data', d => { out += d; const m = out.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); });
    setTimeout(() => fail(new Error(`Chrome tidak siap: ${out}`)), 15000).unref();
  });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  process.once('exit', () => proc.kill());
  let id = 0;
  const waiting = new Map(), problems = [];
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.fail(new Error(m.error.message)) : w.ok(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) problems.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params.entry.level)) problems.push(`${m.params.entry.text} ${m.params.entry.url ?? ''}`);
  };
  ws.onclose = () => { for (const w of waiting.values()) w.fail(new Error('Chrome tertutup')); waiting.clear(); };
  const send = (method, params = {}) => new Promise((ok, fail) => { waiting.set(++id, { ok, fail }); ws.send(JSON.stringify({ id, method, params })); });
  await Promise.all(['Runtime.enable', 'Log.enable', 'Page.enable'].map(m => send(m)));
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const until = async (expression, ms = 15000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(30)) if (await evaluate(expression)) return;
    // One command can stall for about ten seconds while several Chromes run, so look once more.
    if (await evaluate(expression)) return;
    throw new Error(`Waktu habis menunggu: ${expression}`);
  };
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [] : [{ x, y }] });
  return {
    send, evaluate, until, problems, touch,
    goto: async u => { await send('Page.navigate', { url: u }); await until('document.readyState === "complete" && !!window.game'); },
    tap: async (x, y) => { await touch('touchStart', x, y); await touch('touchEnd'); },
    swipe: async dir => {
      const [dx, dy] = { left: [-60, 0], right: [60, 0], up: [0, -60], down: [0, 60] }[dir];
      await touch('touchStart', 195, 500);
      await touch('touchMove', 195 + dx / 2, 500 + dy / 2);
      await touch('touchMove', 195 + dx, 500 + dy);
      await touch('touchEnd');
    },
    key: async code => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, code, key: code, ...(code === 'Enter' ? { windowsVirtualKeyCode: 13, text: type === 'keyDown' ? '\r' : undefined } : {}) }); },
    shot: async file => writeFileSync(file, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')),
    close: async () => {
      const exited = new Promise(r => proc.once('exit', r));
      await send('Browser.close').catch(() => {});
      await Promise.race([exited, sleep(3000)]);
      proc.kill();
      try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome may still hold a lock */ }
    },
  };
}
