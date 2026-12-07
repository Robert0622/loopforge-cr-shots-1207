import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:18088';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })).newPage();
await page.goto(BASE + '/login.html');
await page.evaluate(() => localStorage.setItem('loopforge.lang', 'zh'));
await page.goto(BASE + '/');
await page.waitForTimeout(1200);
await page.fill('input[autocomplete="username"], input[name="login"], #login', 'admin1');
await page.fill('input[type="password"]', 'Passw0rd!234');
await page.click('button[type="submit"]');
await page.waitForTimeout(2500);
await page.evaluate(async () => {
  const boot = await (await fetch('/api/bootstrap')).json();
  state.data = boot; state.currentUser = boot.user || (boot.users || []).find(u => u.id === 1) || null;
  state.projectFilter = 'cr-1908';
  const wf = await (await fetch('/api/workflows/wf-1908')).json();
  state.workflows = [wf]; state.workflow = wf;
  switchView('flow'); renderAll();
});
const impl = await page.evaluate(async () => (await fetch('/api/agents/impl')).json());
// 切换到英文（模拟用户中途切语言）
await page.evaluate(() => { window.__toasts = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && /toast/.test(n.className)) window.__toasts.push(n.textContent.trim() + ' | visible=' + (n.offsetParent !== null)); }))).observe(document.body, { childList: true, subtree: true }); window.__errs = []; window.addEventListener('error', e => window.__errs.push(e.message)); window.addEventListener('unhandledrejection', e => window.__errs.push(String(e.reason))); document.documentElement.dataset.lang = 'en'; });
await page.evaluate(([impl]) => {
  const frame = aiOrchestratorFrame().contentWindow;
  window.dispatchEvent(new MessageEvent('message', { data: { type: 'agentflow-sop-designer-role', tool: 'agents_delete', projectId: 'cr-1908', workflowId: 'wf-1908', role: { id: 'impl', name: 'Impl', projectId: 'cr-1908', updatedAt: impl.updatedAt } }, source: frame, origin: location.origin }));
}, [impl]);
await page.waitForTimeout(1200);
const text = await page.evaluate(() => ({obs: window.__toasts, now: [...document.querySelectorAll('.toast-item')].map(x => x.textContent.trim())})); console.log('errors:', JSON.stringify(await page.evaluate(() => window.__errs)));
console.log('visible toasts:', JSON.stringify(text), 'lang:', await page.evaluate(() => document.documentElement.dataset.lang));
await page.screenshot({ path: 'shots/pr1908/05-toast-after-lang-switch.png' });
console.log('exists:', await page.evaluate(async () => (await fetch('/api/agents/impl')).status));
await browser.close();
