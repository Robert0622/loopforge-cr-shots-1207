import { chromium } from 'playwright-core';
import fs from 'fs';
const fixSrc = fs.readFileSync('helper_real.js', 'utf8').replace('const validityDescriptor = flag => validityProto && Object.getOwnPropertyDescriptor(validityProto, flag)?.get;', 'const validityDescriptor = flag => { const d = validityProto && Object.getOwnPropertyDescriptor(validityProto, flag); return d && typeof d.get === "function" ? d.get : undefined; };');
await one('HEAD', fs.readFileSync('helper_real.js', 'utf8'));
await one('FIX', fixSrc);
await one('FIX+langswitch', fixSrc + "\nnew MutationObserver(() => { if (document.documentElement.dataset.lang === 'en') document.getElementById('validationNotice').hidden = true; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });");
async function one(label, code) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 860, height: 420 }, locale: 'en-US' })).newPage();
  await page.goto('file:///var/lib/open-projects-node/workspaces/thr_752b434c4f51/hv_test3.html');
  await page.evaluate(() => window.__handler = () => save());
  await page.addScriptTag({ content: code + '\nlocalizeNativeValidation();' });
  const res = {};
  // 1) 委托 click 场景：超时填 600（超上限），点击后同步校验失败 -> 弹提示
  await page.fill('#jname', 'my job');
  await page.fill('#timeout', '600');
  await page.click('#f1 button[type=submit]');
  await page.waitForTimeout(250);
  res.delegatedClick = await page.evaluate(() => ({ notice: document.getElementById('validationNotice').hidden ? '-' : document.getElementById('validationNotice').textContent }));
  // 2) 语言切换
  await page.evaluate(() => { document.documentElement.dataset.lang = 'en'; });
  await page.waitForTimeout(50);
  res.afterSwitchToEn = await page.evaluate(() => ({ noticeVisible: !document.getElementById('validationNotice').hidden }));
  await page.evaluate(() => { document.documentElement.dataset.lang = 'zh'; });
  await page.waitForTimeout(3300);
  // 3) 原生 required 场景（字段留空点提交）
  await page.fill('#jname', '');
  await page.fill('#timeout', '30');
  await page.click('#f1 button[type=submit]');
  await page.waitForTimeout(250);
  res.nativeRequired = await page.evaluate(() => ({ lang: document.documentElement.dataset.lang, notice: document.getElementById('validationNotice').hidden ? '-' : document.getElementById('validationNotice').textContent, vm: document.getElementById('jname').validationMessage, submitted: window.__submitted.slice() }));
  if (label === 'HEAD') await page.screenshot({ path: 'shots/pr1911/delegated-click-head.png' });
  if (label === 'FIX') await page.screenshot({ path: 'shots/pr1911/delegated-click-fixed.png' });
  console.log(label, JSON.stringify(res));
  await browser.close();
}
