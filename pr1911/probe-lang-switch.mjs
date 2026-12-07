import { chromium } from 'playwright-core';
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 900, height: 520 } })).newPage();
await page.goto('file:///var/lib/open-projects-node/workspaces/thr_752b434c4f51/hv_test.html');
const notice = () => page.evaluate(() => { const h = document.getElementById('validationNotice'); return h.hidden ? '-' : h.textContent; });
// 中文点击提交 -> 焦点进入字段，1.5 秒内切换到英文界面
await page.click('#f1 button[type=submit]');
await page.waitForTimeout(100);
await page.click('#langen');
await page.waitForTimeout(800);
console.log('zh notice still up after switching to English:', JSON.stringify(await notice()));
await page.screenshot({ path: 'shots/pr1911/lang-switch-stale-zh-notice.png' });
await page.waitForTimeout(3300);
// 多字段表单：浏览器原生落在第一个未通过的字段（这里 secret 还是空的）
await page.click('#langzh');
await page.click('#f2 button[type=submit]');
await page.waitForTimeout(100);
console.log('second form after click, notice=', JSON.stringify(await notice()), 'active=', await page.evaluate(() => document.activeElement.id));
await browser.close();
