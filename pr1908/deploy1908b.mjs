import { chromium } from 'playwright-core';
const BASE = 'http://127.0.0.1:18088';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('PAGEERR ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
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
await page.waitForTimeout(1000);
await page.evaluate(() => {
  state.workflowDirty = false;
  renderAll();
  window.__msgs = [];
  window.addEventListener('message', e => window.__msgs.push(e.data));
  const frame = aiOrchestratorFrame()?.contentWindow;
  window.__frameOk = !!frame;
});
console.log('frame:', await page.evaluate(() => window.__frameOk));
// 模拟设计器推进：begin -> reply(操作草稿) -> end
await page.evaluate(() => {
  const frame = aiOrchestratorFrame().contentWindow;
  window.dispatchEvent(new MessageEvent('message', { data: { type: 'agentflow-sop-designer-begin', requestId: 'cr1908-1' }, source: frame, origin: location.origin }));
});
await page.waitForTimeout(600);
await page.evaluate(() => {
  const frame = aiOrchestratorFrame().contentWindow;
  const wf = state.workflow;
  const body = { id: wf.id, name: wf.name, nodes: [{ id: 'rev', name: '评审', type: 'agent', agentId: 'impl', nodePrompt: '只检查空指针问题', position: { x: 100, y: 100 } }, { id: 'gate', name: '确认', type: 'approval', taskPrompt: '人工确认', position: { x: 360, y: 100 } }], edges: [{ id: 'e1', source: 'rev', target: 'gate', when: 'success' }], sandboxProfileId: wf.sandboxProfileId };
  window.dispatchEvent(new MessageEvent('message', { data: { type: 'agentflow-sop-designer-reply', draft: { tool: 'workflows_save', body } }, source: frame, origin: location.origin }));
});
await page.waitForTimeout(1500);
console.log('workflow nodes:', JSON.stringify(await page.evaluate(() => (state.workflow.nodes || []).map(n => [n.id, n.name, n.nodePrompt || n.taskPrompt]))));
console.log('edges:', JSON.stringify(await page.evaluate(() => state.workflow.edges)), 'dirty:', await page.evaluate(() => state.workflowDirty));
await page.screenshot({ path: 'shots/pr1908/03-edit-applied.png' });
// 删除最后一个节点
await page.evaluate(() => {
  const frame = aiOrchestratorFrame().contentWindow;
  state.selectedNode = 'rev';
  window.dispatchEvent(new MessageEvent('message', { data: { type: 'agentflow-sop-designer-begin', requestId: 'cr1908-2' }, source: frame, origin: location.origin }));
});
await page.waitForTimeout(500);
await page.evaluate(() => {
  const frame = aiOrchestratorFrame().contentWindow;
  const wf = state.workflow;
  window.dispatchEvent(new MessageEvent('message', { data: { type: 'agentflow-sop-designer-reply', draft: { tool: 'workflows_save', body: { ...wf, nodes: [], edges: [] } } }, source: frame, origin: location.origin }));
});
await page.waitForTimeout(1200);
console.log('after remove all: nodes=', JSON.stringify(await page.evaluate(() => (state.workflow.nodes || []).map(n => n.id))), 'selected=', await page.evaluate(() => state.selectedNode), 'dirty=', await page.evaluate(() => state.workflowDirty));
await page.screenshot({ path: 'shots/pr1908/04-empty-canvas.png' });
// 后端是否接受空 LOOP（UI 保存路径）
const saveResult = await page.evaluate(async () => { try { const r = await api('/api/workflows', { method: 'PUT', body: JSON.stringify(state.workflow) }); return { ok: true, nodes: (r.nodes || []).length }; } catch (e) { return { ok: false, error: e.message }; } });
console.log('save empty:', JSON.stringify(saveResult));
if (saveResult.ok) { await page.evaluate(() => { const wf = state.workflow; wf.nodes = [{ id: 'rev', name: '评审', type: 'agent', agentId: 'impl', nodePrompt: 'review it', position: { x: 100, y: 100 } }]; wf.edges = []; state.workflow = wf; state.workflowDirty = true; return api('/api/workflows', { method: 'PUT', body: JSON.stringify(wf) }); }); }
console.log('errors:', JSON.stringify(errors.slice(0, 6)));
await browser.close();
