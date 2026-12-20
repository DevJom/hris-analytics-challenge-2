// Run with Node 22 against the local app, synthetic fixture API and a Chromium
// debugging endpoint. See docs/data-privacy.md for prerequisites and the command.
import assert from 'node:assert/strict';

const origin = process.env.AUDIT_WEB_ORIGIN ?? 'http://127.0.0.1:3000';
const api = process.env.AUDIT_API_ORIGIN ?? 'http://127.0.0.1:4000';
const browser = process.env.AUDIT_BROWSER_ORIGIN ?? 'http://127.0.0.1:9224';
const password = process.env.AUDIT_TEST_PASSWORD;
assert.ok(password, 'Set AUDIT_TEST_PASSWORD to the synthetic fixture password.');
let socket;
let sequence = 0;
const calls = new Map();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { calls.delete(id); reject(new Error(`${method} timed out`)); }, 30000);
    calls.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(`Browser expression failed: ${expression}`);
  return result.result.value;
}
async function wait(expression) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await evaluate(expression)) return;
    await delay(100);
  }
  const state = await evaluate(`({ path: location.pathname + location.search, focus: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.id, alert: document.querySelector('#audit-filter-notice[role=alert]')?.textContent, busy: document.querySelector('[aria-busy][class*=workspace]')?.getAttribute('aria-busy') })`);
  throw new Error(`Timed out: ${expression}. State: ${JSON.stringify(state)}`);
}
async function settled() {
  await delay(150);
  await wait(`document.querySelector('[aria-busy][class*=workspace]')?.getAttribute('aria-busy') === 'false'`);
}
async function open(path = '/audit-logs') {
  await cdp('Page.navigate', { url: origin + path });
  await wait(`location.pathname === ${JSON.stringify(path.split('?')[0])} && document.readyState === 'complete'`);
  if (path.startsWith('/audit-logs')) { await wait(`!!document.querySelector('#audit-search')`); await settled(); }
}
async function click(selector) { await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`); }
async function select(selector, value) {
  await evaluate(`(() => { const input = document.querySelector(${JSON.stringify(selector)}); input.value = ${JSON.stringify(value)}; input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
}
async function type(selector, text) {
  await evaluate(`(() => { const input = document.querySelector(${JSON.stringify(selector)}); input.focus(); input.select(); })()`);
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
  if (text) await cdp('Input.insertText', { text });
}
async function key(key, code = key, windowsVirtualKeyCode = 13) {
  for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', {
    type, key, code, windowsVirtualKeyCode,
    ...(type === 'keyDown' && key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}),
  });
}
async function date(selector, value) {
  await evaluate(`(() => { const input = document.querySelector(${JSON.stringify(selector)}); input.focus(); input.value = ${JSON.stringify(value)}; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
}
async function clear() {
  await click('button[class*=clear]');
  await wait(`!new URL(location.href).searchParams.get('search') && !new URL(location.href).searchParams.get('dateFrom') && !new URL(location.href).searchParams.get('viewerRole')`);
  await settled();
}
async function authenticate(email) {
  const response = await fetch(api + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200, 'Synthetic fixture sign-in failed');
  return (await response.json()).token;
}

try {
  const token = await authenticate(process.env.AUDIT_TEST_ADMIN ?? 'joanna.espiritu@kalinaw.test');
  const tab = await fetch(browser + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json());
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }); });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const call = calls.get(message.id);
    if (!call) return;
    clearTimeout(call.timer);
    calls.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  });
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await cdp('Network.setCookie', { name: 'hris_session', value: token, url: origin, httpOnly: true, sameSite: 'Lax' });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1600, height: 1080, deviceScaleFactor: 1, mobile: false });
  await open();

  await type('#audit-search', 'abc');
  await wait(`document.querySelector('#audit-search').getAttribute('aria-invalid') === 'true'`);
  await click('button[aria-busy]');
  await settled();
  assert.equal(await evaluate(`document.querySelector('#audit-search').value`), '');
  assert.equal(await evaluate(`!!document.querySelector('[role=alert]')`), false);
  await type('#audit-search', '1');
  await wait(`new URL(location.href).searchParams.get('search') === '1'`);
  await settled();
  await select('#audit-role', 'admin');
  await wait(`new URL(location.href).searchParams.get('viewerRole') === 'admin'`);
  await settled();
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('tbody tr')).every(row => row.innerText.includes('Admin'))`), true);
  await clear();
  assert.equal(await evaluate(`document.activeElement.id`), 'audit-search');
  console.log('PASS live combined filters, clear and invalid-search Refresh recovery');

  // A pending debounce must not reapply an invalid draft after Refresh.
  await type('#audit-search', 'abc');
  await click('button[aria-busy]');
  await delay(400);
  await settled();
  assert.equal(await evaluate(`!!document.querySelector('[role=alert]')`), false);
  assert.equal(await evaluate(`document.querySelector('#audit-search').value`), '');
  console.log('PASS Refresh cancels queued search work');

  await click('button[aria-label^="Date range:"]');
  const before = await evaluate('location.href');
  await date('#audit-from', '0020-12-20');
  await delay(400);
  assert.equal(await evaluate('location.href'), before, 'Typing a partial year must not navigate');
  await date('#audit-from', '2026-12-20');
  await evaluate(`document.querySelector('#audit-to').focus()`);
  await wait(`new URL(location.href).searchParams.get('dateFrom') === '2026-12-20'`);
  await settled();
  await date('#audit-to', '2026-12-19');
  await key('Enter');
  await wait(`document.querySelector('#audit-to').getAttribute('aria-invalid') === 'true'`);
  assert.equal(await evaluate(`document.querySelector('#audit-search').getAttribute('aria-invalid')`), 'false');
  assert.equal(await evaluate(`document.querySelector('#audit-to').getAttribute('aria-describedby')`), 'audit-date-notice');
  assert.equal(await evaluate(`!!document.querySelector('#audit-date-notice[role=alert]')`), true);
  await date('#audit-to', '2026-12-21');
  await key('Enter');
  await wait(`new URL(location.href).searchParams.get('dateTo') === '2026-12-21'`);
  await settled();
  assert.equal(await evaluate(`!!document.querySelector('[role=alert]')`), false);
  await key('Escape', 'Escape', 27);
  await clear();
  console.log('PASS typed dates wait for blur/Enter, date errors target dates and correction recovers');

  await evaluate(`document.querySelector('button[aria-label^="Date and time,"]').focus()`);
  await key('Enter');
  await wait(`new URL(location.href).searchParams.get('sort') === 'oldest'`);
  await settled();
  assert.equal(await evaluate(`document.activeElement.getAttribute('aria-label')?.startsWith('Date and time,')`), true);
  assert.equal(await evaluate(`document.querySelector('th[aria-sort]').getAttribute('aria-sort')`), 'ascending');
  await evaluate(`document.querySelector('a[aria-label="Page 2"]').focus()`);
  await key('Enter');
  await wait(`new URL(location.href).searchParams.get('page') === '2'`);
  await settled();
  assert.equal(await evaluate(`document.activeElement.getAttribute('aria-label')`), 'Page 2');
  await key('Tab', 'Tab', 9);
  assert.notEqual(await evaluate(`document.activeElement.tagName`), 'BODY');
  await evaluate(`document.querySelector('a[aria-label="Previous page"]').focus()`);
  await key('Enter');
  await wait(`new URL(location.href).searchParams.get('page') === '1'`);
  await settled();
  assert.equal(await evaluate(`document.activeElement.getAttribute('aria-current')`), 'page', 'At the first page, focus moves to the current page when Previous becomes disabled');
  console.log('PASS keyboard sorting and pagination preserve focus and continuation');

  // Use a slow response to exercise pending-state focus and duplicate-action guards.
  await cdp('Network.emulateNetworkConditions', { offline: false, latency: 500, downloadThroughput: -1, uploadThroughput: -1 });
  await evaluate(`document.querySelector('button[aria-label^="Date and time,"]').focus()`);
  await key('Enter');
  await wait(`document.querySelector('button[aria-label^="Date and time,"]').getAttribute('aria-disabled') === 'true'`);
  assert.equal(await evaluate(`document.activeElement.getAttribute('aria-label')?.startsWith('Date and time,')`), true);
  await settled();
  await cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  console.log('PASS focus remains during delayed navigation');

  for (const path of ['/', '/login']) {
    await cdp('Page.navigate', { url: origin + path });
    await wait(`location.pathname === '/dashboard' && document.readyState === 'complete'`);
  }
  await open();
  await click('header a[href="/dashboard"]');
  await wait(`location.pathname === '/dashboard'`);
  console.log('PASS home, signed-in login and logo open Dashboard');

  await open();
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert.equal(await evaluate('document.documentElement.scrollWidth > innerWidth'), false);
  console.log('PASS mobile layout keeps overflow inside the table');
  const hr = await authenticate(process.env.AUDIT_TEST_HR ?? 'ferdinand.lim@kalinaw.test');
  await cdp('Network.setCookie', { name: 'hris_session', value: hr, url: origin, httpOnly: true, sameSite: 'Lax' });
  await cdp('Page.navigate', { url: origin + '/audit-logs' });
  await wait(`location.pathname === '/employees'`);
  assert.equal((await fetch(api + '/audit-logs', { headers: { Authorization: 'Bearer ' + hr } })).status, 403);
  console.log('PASS non-Admin page and API access restrictions');
  console.log('8 browser regression scenarios passed.');
} finally {
  if (socket?.readyState === WebSocket.OPEN) {
    await cdp('Page.close').catch(() => {});
    socket.close();
  }
  for (const call of calls.values()) clearTimeout(call.timer);
}
