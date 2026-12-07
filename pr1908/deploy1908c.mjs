import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:18088';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERR ' + e.message));
await page.goto(BASE + '/login.html');
await page.evaluate(() => localStorage.setItem('loopforge.lang', 'zh'));
await page.goto(BASE + '/');
await page.waitForTimeout(1200);
await page.fill('input[autocomplete="username"], input[name="login"], #login', 'admin1');
await page.fill('input[type="password"]', 'Passw0rd!234');
await page.click('button[type="submit"]');
await page.waitForTimeout(2500);
const toasts = async () => page.evaluate(() => [...document.querySelectorAll('.toast')].map(t => t.textContent.trim()));
await page.evaluate(async () => {
  const boot = await (await fetch('/api/bootstrap')).json();
  state.data = boot; state.currentUser = boot.user || (boot.users || []).find(u => u.id === 1) || null;
  state.projectFilter = 'cr-1908';
  const wf = await (await fetch('/api/workflows/wf-1908')).json();
  state.workflows = [wf]; state.workflow = wf;
  switchView('flow'); renderAll();
});
await page.waitForTimeout(800);
const send = async (type, payload) => page.evaluate(([type, payload]) => {
  const frame = aiOrchestratorFrame().contentWindow;
  window.dispatchEvent(new MessageEvent('message', { data: { type, ...payload }, source: frame, origin: location.origin }));
}, [type, payload]);
const prevUpd = '2026-12-07T10:20:33.866573386Z'; // reviewer 初始 updatedAt（用于过期草稿）

// R1: 保存角色修改（正常）
await page.evaluate(() => { window.afConfirm = async () => true; window.__afCalls = []; const orig = afConfirm; window.afConfirm = async (o) => { window.__afCalls.push(o); return true; }; });
await send('agentflow-sop-designer-role', { tool: 'agents_save', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: 'X', changes: { prompt: 'P 【改】' } } });
await page.waitForTimeout(1200);
let full = await page.evaluate(async () => (await fetch('/api/agents/impl')).json());
// updatedAt 需要是当前值：先取，再发
const cur = full.updatedAt;
await send('agentflow-sop-designer-role', { tool: 'agents_save', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: cur, changes: { prompt: 'P 【改】' } } });
await page.waitForTimeout(1500);
console.log('R1 series:', JSON.stringify((await page.evaluate(() => window.__afCalls||[])).map(o => o.title))); console.log('R1 prompt now:', await page.evaluate(async () => (await fetch('/api/agents/impl')).json().then(r => r.prompt)), 'toasts:', JSON.stringify(await toasts()));

// R2: 过期草稿
const stale = (await page.evaluate(async () => (await fetch('/api/agents/impl')).json())).updatedAt;
await page.evaluate(async (stale) => { const r = await api('/api/agents', { method: 'PUT', body: JSON.stringify({ id: 'impl', projectId: 'cr-1908', updatedAt: stale, changes: { prompt: 'P 【别人已改】' } }) }); return r; }, stale);
await send('agentflow-sop-designer-role', { tool: 'agents_save', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: stale, changes: { prompt: 'P 【过期草稿】' } } });
await page.waitForTimeout(1200);
console.log('R1 confirm:', JSON.stringify(await page.evaluate(() => (window.__afCalls||[]).slice(-1))), 'R2 stale toast:', JSON.stringify(await toasts().then(t => t.slice(-1))), 'prompt:', await page.evaluate(async () => (await fetch('/api/agents/impl')).json().then(r => r.prompt)));

// R3: 删除被画布引用的角色
await page.evaluate(() => { window.afConfirm = async () => true; window.__afCalls = []; const orig = afConfirm; window.afConfirm = async (o) => { window.__afCalls.push(o); return true; }; });
const implNow = (await page.evaluate(async () => (await fetch('/api/agents/impl')).json())).updatedAt;
await send('agentflow-sop-designer-role', { tool: 'agents_delete', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: implNow } });
await page.waitForTimeout(1200);
await page.waitForTimeout(6000);
console.log('R3 slow-check exists:', await page.evaluate(async () => (await fetch('/api/agents/impl')).status), 'R3 afCalls:', JSON.stringify(await page.evaluate(() => (window.__afCalls||[]).slice(-1))), 'R3 delete-referenced toasts:', JSON.stringify(await toasts().then(t => t.slice(-1))), 'still exists:', await page.evaluate(async () => (await fetch('/api/agents/impl')).status));

// R4: 用户拒绝确认卡
await page.evaluate(() => { window.afConfirm = async (o) => { window.__afReject = o; return false; }; });
const implNow2 = (await page.evaluate(async () => (await fetch('/api/agents/impl')).json())).updatedAt;
await send('agentflow-sop-designer-role', { tool: 'agents_save', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: implNow2, changes: { prompt: 'P 【被拒绝】' } } });
await page.waitForTimeout(1000);
console.log('R4 reject dialog:', JSON.stringify(await page.evaluate(() => window.__afReject || null)), 'R4 prompt after reject:', await page.evaluate(async () => (await fetch('/api/agents/impl')).json().then(r => r.prompt)));

// R5: 跨项目草稿
await page.evaluate(() => { window.afConfirm = async () => true; window.__afCalls = []; const orig = afConfirm; window.afConfirm = async (o) => { window.__afCalls.push(o); return true; }; });
await send('agentflow-sop-designer-role', { tool: 'agents_save', projectId: 'p1', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'p1', updatedAt: '2026-01-01T00:00:00Z', changes: { prompt: 'x' } } });
await page.waitForTimeout(800);
console.log('R5 cross-project toast:', JSON.stringify(await toasts().then(t => t.slice(-1))));
console.log('R5 lang:', await page.evaluate(() => document.documentElement.dataset.lang), 'errors:', JSON.stringify(errors));
await browser.close();
