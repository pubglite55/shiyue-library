import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(resolve(process.env.BROWSER_HARNESS ?? '.', 'package.json'));
const { launch } = require('puppeteer-core');
const server = await preview({ preview: { host: '127.0.0.1', port: 4217, strictPort: true } });
const origin = 'http://127.0.0.1:4217';
let browser;
try {
  browser = await launch({ executablePath: process.env.CHROME_PATH, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setRequestInterception(true);
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin === origin || url.protocol === 'data:') return void request.continue();
    external.push(url.origin);
    void request.abort();
  });
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('shiye-session-v1', 'fixture-session');
    window.fixtureMode = 'initial';
    window.fetch = async (url, options) => {
      if (!String(url).endsWith('/rest/v1/rpc/api_bootstrap') || options.method !== 'POST') {
        throw new Error('Unexpected request in refresh fixture');
      }
      if (window.fixtureMode === 'offline') throw new TypeError('Fixture network disconnect');
      if (window.fixtureMode === 'invalid') return Response.json({ ok: true, books: [] });
      return Response.json({
        ok: true,
        user: window.fixtureMode === 'expired' ? null : { id: 'staff', username: 'fixture', role: 'admin', name: '测试馆员', readerId: null },
        books: [{ id: 'book', isbn: '9787020090006', title: window.fixtureMode === 'updated' ? '更新后馆藏' : '基线馆藏', author: '测试作者', publisher: '测试出版社', category: '文学', coverColor: '#6E6248', summary: '', totalCopies: 2, availableCopies: 2, active: true }],
        readers: [], loans: [],
      });
    };
  });
  const refresh = async (mode, type, message) => {
    await page.evaluate((value) => { window.fixtureMode = value; }, mode);
    await page.click('button[aria-label="刷新数据"]');
    await page.waitForFunction((kind, text) => [...document.querySelectorAll('[data-sonner-toast]')].some(
      (toast) => toast.dataset.type === kind && toast.textContent.includes(text),
    ), { timeout: 6000 }, type, message);
  };
  const table = () => page.$eval('ul[aria-label="馆藏结果"]', (element) => element.innerText);
  await page.goto(`${origin}/admin/books`);
  await page.waitForSelector('ul[aria-label="馆藏结果"] > li', { timeout: 10000 });
  await refresh('offline', 'error', '网络连接失败');
  assert.match(await table(), /基线馆藏/);
  await refresh('invalid', 'error', '异常数据');
  assert.match(await table(), /基线馆藏/);
  await refresh('updated', 'success', '数据已刷新');
  assert.match(await table(), /更新后馆藏/);
  await refresh('expired', 'error', '登录已失效');
  await page.waitForFunction(() => location.pathname === '/login');
  assert.equal(await page.evaluate(() => localStorage.getItem('shiye-session-v1')), null);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log('PASS admin refresh: offline and malformed responses preserve data, success updates it, no external traffic');
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
