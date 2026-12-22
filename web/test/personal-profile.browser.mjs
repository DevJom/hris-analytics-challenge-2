// Run only against a disposable synthetic database and a Chromium debugging endpoint.
import assert from 'node:assert/strict';

const web = process.env.PROFILE_WEB_ORIGIN ?? 'http://127.0.0.1:3001';
const api = process.env.PROFILE_API_ORIGIN ?? 'http://127.0.0.1:4444';
const browser = process.env.PROFILE_BROWSER_ORIGIN ?? 'http://127.0.0.1:9225';
const password = process.env.PROFILE_TEST_PASSWORD;
assert.ok(password, 'Set PROFILE_TEST_PASSWORD for the synthetic sample accounts.');

let socket;
let tab;
let sequence = 0;
const pending = new Map();
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function cdp(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} timed out`)); }, 30000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error('Browser evaluation failed.');
  return result.result.value;
}
async function waitFor(expression) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await evaluate(expression)) return;
    await pause(100);
  }
  const state = await evaluate(`({ path: location.pathname, dialogOpen: !!document.querySelector('dialog[aria-label^="Employee profile"]')?.open,
    popoverOpen: !!document.querySelector('[popover]:popover-open'),
    loading: !!document.querySelector('section[aria-label="Personal information"]')?.textContent.includes('Loading personal information'),
    error: !!document.querySelector('section[aria-label="Personal information"] [role="alert"]'),
    fieldCount: document.querySelectorAll('section[aria-label="Personal information"] dt').length })`);
  throw new Error(`Timed out waiting for the employee profile: ${JSON.stringify(state)}`);
}
async function signIn(email) {
  const response = await fetch(api + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200, 'Synthetic sign-in failed.');
  return (await response.json()).token;
}
async function directory(token) {
  const response = await fetch(api + '/employees?includePersonalInfo=false', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 200, 'Synthetic work directory failed.');
  return (await response.json()).data;
}
async function auditCount(token) {
  const response = await fetch(api + '/audit-logs', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(response.status, 200, 'Synthetic audit lookup failed.');
  return (await response.json()).total;
}
async function openProfile(token, employee) {
  await cdp('Network.setCookie', { name: 'hris_session', value: token, url: web, httpOnly: true, sameSite: 'Lax' });
  await cdp('Page.navigate', { url: web + '/employees?search=' + encodeURIComponent(employee.employeeNo) });
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('button[aria-label^="Actions for"]')`);
  await pause(800);
  await evaluate(`document.querySelector('button[aria-label^="Actions for"]').click()`);
  await waitFor(`!!document.querySelector('[popover]:popover-open button[aria-haspopup="dialog"]')`);
  await evaluate(`document.querySelector('[popover]:popover-open button[aria-haspopup="dialog"]').click()`);
  await waitFor(`document.querySelector('dialog[aria-label^="Employee profile"]')?.open === true`);
  await waitFor(`!document.querySelector('dialog[aria-label^="Employee profile"]').textContent.includes('Loading personal information')`);
}
async function profileState() {
  return evaluate(`(() => {
    const dialog = document.querySelector('dialog[aria-label^="Employee profile"]');
    const section = dialog?.querySelector('section[aria-label="Personal information"]');
    const birth = [...(section?.querySelectorAll('dt') ?? [])].find(item => item.textContent === 'Birth date');
    return { full: section?.textContent.includes('Full access'), masked: section?.textContent.includes('Masked access'),
      restricted: section?.textContent.includes('restricted for this account'), birth: birth?.nextElementSibling?.textContent,
      fieldCount: section?.querySelectorAll('dt').length ?? 0 };
  })()`);
}
async function closeProfile() {
  await evaluate(`document.querySelector('dialog[aria-label^="Employee profile"]').close()`);
  await waitFor(`document.querySelector('dialog[aria-label^="Employee profile"] section[aria-label="Personal information"]')?.querySelectorAll('dt').length === 0`);
}

try {
  const identities = {
    admin: await signIn('joanna.espiritu@kalinaw.test'),
    hr: await signIn('ferdinand.lim@kalinaw.test'),
    lead: await signIn('juan.flores@kalinaw.test'),
    employee: await signIn('lea.bautista@kalinaw.test'),
  };
  const people = await directory(identities.admin);
  const admin = people.find(person => person.workEmail === 'joanna.espiritu@kalinaw.test');
  const lead = people.find(person => person.workEmail === 'juan.flores@kalinaw.test');
  const employee = people.find(person => person.workEmail === 'lea.bautista@kalinaw.test');
  assert.ok(admin && lead && employee, 'Synthetic role fixtures are incomplete.');
  const teamMember = people.find(person => person.teamId === lead.teamId && person.id !== lead.id);
  const otherTeam = people.find(person => person.teamId !== lead.teamId && person.id !== lead.id);
  assert.ok(teamMember && otherTeam, 'Synthetic team fixtures are incomplete.');

  tab = await fetch(browser + '/json/new?about:blank', { method: 'PUT' }).then(response => response.json());
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    const call = pending.get(message.id);
    if (!call) return;
    clearTimeout(call.timer);
    pending.delete(message.id);
    if (message.error) call.reject(new Error(message.error.message));
    else call.resolve(message.result);
  });
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  const before = await auditCount(identities.admin);
  await openProfile(identities.admin, admin);
  const masked = await profileState();
  assert.ok(masked.masked && masked.birth === '****-**-**' && masked.fieldCount === 12, 'Admin mask did not render.');
  assert.equal(await auditCount(identities.admin), before + 1, 'A profile opening should create one audit row.');
  await closeProfile();
  console.log('PASS Admin masking, on-demand audit and cleared dialog state');

  await openProfile(identities.hr, admin);
  const full = await profileState();
  assert.ok(full.full && /^\d{4}-\d{2}-\d{2}$/.test(full.birth) && full.fieldCount === 12, 'HR full view did not render.');
  await closeProfile();
  console.log('PASS HR full personal view');

  await openProfile(identities.lead, lead);
  assert.ok((await profileState()).full, 'Lead self-view did not render.');
  await closeProfile();
  await openProfile(identities.lead, teamMember);
  assert.ok((await profileState()).masked, 'Lead team mask did not render.');
  await closeProfile();
  await openProfile(identities.lead, otherTeam);
  assert.ok((await profileState()).restricted, 'Lead cross-team denial did not render.');
  await closeProfile();
  console.log('PASS Team Lead self, team and cross-team views');

  await openProfile(identities.employee, employee);
  assert.ok((await profileState()).full, 'Employee self-view did not render.');
  await closeProfile();
  await openProfile(identities.employee, admin);
  assert.ok((await profileState()).restricted, 'Employee other-record denial did not render.');
  await closeProfile();
  console.log('PASS Employee self and other-record views');
} finally {
  socket?.close();
  if (tab) await fetch(browser + '/json/close/' + tab.id).catch(() => {});
}
