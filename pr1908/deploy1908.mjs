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
await page.waitForTimeout(1500);
// 登录（如需要）
const loginVisible = await page.locator('input[name="login"], #login, input[autocomplete="username"]').first().isVisible().catch(() => false);
console.log('login form visible:', loginVisible);
if (loginVisible) {
  await page.fill('input[autocomplete="username"], input[name="login"], #login', 'admin1');
  await page.fill('input[type="password"]', 'Passw0rd!234');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(2500);
}
console.log('title:', await page.title());
await page.screenshot({ path: 'shots/pr1908/00-home.png' });
// 进入项目
await page.screenshot({ path: 'shots/pr1908/01-project.png' });
// 建立前端状态，打开 LOOP 视图
await page.evaluate(async () => {
  const boot = await (await fetch('/api/bootstrap')).json();
  state.data = boot; state.currentUser = boot.users?.find(u => u.id === 1) || boot.currentUser || null;
  state.projectFilter = 'cr-1908';
  const wf = await (await fetch('/api/workflows/wf-1908')).json();
  state.workflows = [wf];
  state.workflow = wf;
  switchView('flow');
  renderAll();
});
await page.waitForTimeout(1200);
await page.screenshot({ path: 'shots/pr1908/02-flow.png' });
console.log(JSON.stringify(await page.evaluate(() => ({ view: activeViewName(), wf: state.workflow?.id, nodes: state.workflow?.nodes?.map(n => n.id) }))));
console.log('errors:', errors.slice(0, 5));
await browser.close();
