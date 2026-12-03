import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { preview } from 'vite';

const require = createRequire(resolve(process.env.BROWSER_HARNESS ?? '.', 'package.json'));
const { launch } = require('puppeteer-core');
const origin = 'http://127.0.0.1:4218';
const server = await preview({ preview: { host: '127.0.0.1', port: 4218, strictPort: true } });
const output = process.env.SCREENSHOT_DIR;
const books = [
  ['city', '9787020090006', '围城', '钱锺书', '文学', '#6E6248'],
  ['history', '9787108009821', '万历十五年', '黄仁宇', '历史', '#A2482F'],
  ['science', '9787544860431', '万物简史', '比尔·布莱森', '科学', '#4B5D5C'],
].map(([id, isbn, title, author, category, coverColor]) => ({ id, isbn, title, author, category, coverColor, active: true, totalCopies: 3, availableCopies: 2, publisher: '测试出版社', summary: '隔离回归使用的书目简介，不是生产数据。' }));
let browser;
try {
  if (output) await mkdir(output, { recursive: true });
  browser = await launch({ executablePath: process.env.CHROME_PATH, headless: true });
  const errors = [];
  const blocked = [];
  for (const [width, height, pages] of [
    [390, 844, [['/reader', 'h1', 'home'], ['/reader/search', 'input[aria-label="搜索图书"]', 'search'], ['/reader/book/city', 'h1', 'detail'], ['/reader/me?fixture=reader', 'h1', 'me'], ['/reader/story', '.story-hero-title', 'story'], ['/login', '#login-username', 'login'], ['/register', '#reg-name', 'register'], ['/admin/books', 'h1', 'admin']]],
    [1440, 900, [['/reader', 'h1', 'home'], ['/reader/search', 'input[aria-label="搜索图书"]', 'search'], ['/reader/me?fixture=reader', 'h1', 'me'], ['/login', '#login-username', 'login'], ['/register', '#reg-name', 'register'], ['/admin/books', 'ul[aria-label="馆藏结果"] > li', 'admin']]],
  ]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.origin === origin || url.protocol === 'data:') return void request.continue();
      blocked.push(url.origin);
      void request.abort();
    });
    await page.evaluateOnNewDocument((catalog) => {
      const scenario = new URLSearchParams(location.search).get('fixture');
      const admin = scenario === 'admin' || (location.pathname.startsWith('/admin/') && scenario !== 'reader');
      const reader = scenario === 'reader';
      const loginScenario = scenario === 'login';
      const registerScenario = scenario === 'register';
      const user = admin ? { id: 'staff', username: 'staff', role: 'admin', name: '测试馆员', readerId: null } : reader ? { id: 'account', username: 'reader', role: 'reader', name: '测试读者', readerId: 'reader-id' } : null;
      const readerLoanData = reader && ['/reader', '/reader/loans', '/reader/report'].includes(location.pathname);
      if (user) localStorage.setItem('shiye-session-v1', 'isolated-session');
      else localStorage.removeItem('shiye-session-v1');
      const offset = (days) => { const date = new Date(); date.setDate(date.getDate() + days); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
      const year = String(new Date().getFullYear());
      const loan = { id: 'loan-overdue', readerId: 'reader-id', bookId: 'city', borrowDate: '2020-01-01', dueDate: '2020-01-31', returnDate: null, status: 'borrowed' };
      const dueSoon = { id: 'loan-due', readerId: 'reader-id', bookId: 'city', borrowDate: offset(-5), dueDate: offset(3), returnDate: null, status: 'borrowed' };
      const returned = { id: 'loan-returned', readerId: 'reader-id', bookId: 'history', borrowDate: `${year}-03-10`, dueDate: `${year}-04-09`, returnDate: `${year}-04-01`, status: 'returned' };
      const priorYear = { id: 'loan-prior', readerId: 'reader-id', bookId: 'science', borrowDate: `${Number(year) - 1}-08-01`, dueDate: `${Number(year) - 1}-08-31`, returnDate: `${Number(year) - 1}-08-20`, status: 'returned' };
      const snapshot = { ok: true, user, books: scenario === 'empty' ? catalog.map((book) => ({ ...book, availableCopies: 0 })) : catalog, readers: admin ? [{ id: 'reader-id', name: '测试读者', studentId: 'TEST1234', phone: '10000000000' }] : [], loans: admin ? [loan] : readerLoanData ? [dueSoon, returned, priorYear] : [], serverToday: offset(0) };
      window.borrowRequests = 0;
      window.returnRequests = 0;
      window.loginRequests = 0;
      window.registerRequests = 0;
      window.fetch = async (url, options) => {
        if (options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_bootstrap')) return Response.json(snapshot);
        if (loginScenario && options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_login')) {
          window.loginRequests += 1;
          return Response.json({ ok: true, token: 'isolated-login-token', message: '登录成功。', state: { ...snapshot, user: { id: 'account', username: 'reader', role: 'reader', name: '测试读者', readerId: 'reader-id' } } });
        }
        if (registerScenario && options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_register')) {
          window.registerRequests += 1;
          return Response.json({ ok: true, token: 'isolated-register-token', message: '注册成功。', state: { ...snapshot, user: { id: 'new-account', username: 'new-reader', role: 'reader', name: '新读者', readerId: 'new-reader-id' } } });
        }
        if (reader && String(url).endsWith('/rest/v1/rpc/api_borrow')) {
          const args = JSON.parse(options.body);
          if (args.p_book_id !== 'city' || args.p_token !== 'isolated-session') throw new Error('Unexpected borrow arguments');
          window.borrowRequests += 1;
          await new Promise((resolve) => setTimeout(resolve, 250));
          return Response.json({ ok: true, state: { ...snapshot, books: catalog.map((book) => book.id === 'city' ? { ...book, availableCopies: 1 } : book), loans: [{ id: 'loan', readerId: 'reader-id', bookId: 'city', borrowDate: '2026-12-03', dueDate: '2027-01-02', returnDate: null, status: 'borrowed' }] } });
        }
        if ((admin || readerLoanData) && options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_return')) {
          const args = JSON.parse(options.body);
          const target = snapshot.loans.find((item) => item.id === args.p_loan_id);
          if (!target) throw new Error('Unexpected return arguments');
          window.returnRequests += 1;
          await new Promise((resolve) => setTimeout(resolve, 180));
          if (window.returnRequests === 1) return Response.json({ ok: false, message: '测试：该记录暂不能归还。' });
          const restored = snapshot.books.find((book) => book.id === target.bookId);
          if (restored) restored.availableCopies += 1;
          Object.assign(target, { status: 'returned', returnDate: offset(0) });
          return Response.json({ ok: true, state: snapshot });
        }
        if (admin && options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_admin_delete_book')) {
          const args = JSON.parse(options.body);
          if (args.p_id !== 'science') throw new Error('Unexpected delete arguments');
          snapshot.books = snapshot.books.filter((book) => book.id !== args.p_id);
          return Response.json({ ok: true, state: snapshot });
        }
        if (admin && options?.method === 'POST' && String(url).endsWith('/rest/v1/rpc/api_admin_borrow')) {
          const args = JSON.parse(options.body);
          if (args.p_reader_id !== 'reader-id' || args.p_book_id !== 'history') throw new Error('Unexpected admin borrow arguments');
          window.borrowRequests += 1;
          snapshot.books.find((book) => book.id === 'history').availableCopies -= 1;
          snapshot.loans.push({ ...loan, id: 'registered', bookId: 'history', status: 'borrowed', borrowDate: '2026-12-03', dueDate: '2099-01-02', returnDate: null });
          return Response.json({ ok: true, state: snapshot });
        }
        throw new Error('Unexpected fixture request');
      };
    }, books);
    for (const [route, ready, label] of pages) {
      await page.goto(`${origin}${route}`);
      await page.waitForSelector(ready, { visible: true, timeout: 10000 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${route} at ${width}px`);
      if (output) await page.screenshot({ path: resolve(output, `${label}-${width}.png`) });
      if (route === '/reader') {
        const search = 'input[aria-label="检索馆藏"]';
        await page.type(search, '围城');
        await page.$eval(search, (input) => input.form.requestSubmit());
        await page.waitForFunction(() => location.pathname === '/reader/search' && new URLSearchParams(location.search).get('q') === '围城');
        await page.waitForSelector('a[href="/reader/book/city"]', { visible: true });
        assert.equal(await page.$('a[href="/reader/book/science"]'), null);
        await page.goto(`${origin}/reader?fixture=reader`);
        await page.waitForFunction(() => document.body.innerText.includes('天后应还'));
        if (output) await page.screenshot({ path: resolve(output, `home-due-soon-${width}.png`) });
      }
      if (route === '/reader/me?fixture=reader') {
        assert.equal(await page.$("a[href='/reader/report']") !== null, true);
      }
    }
    if (width === 390) {
      await page.goto(`${origin}/reader/book/city`);
      await page.waitForSelector('a[href^="/login?next="]', { visible: true });
      const next = await page.$eval('a[href^="/login?next="]', (link) => new URL(link.href).searchParams.get('next'));
      assert.equal(next, '/reader/book/city');
      await page.goto(`${origin}/reader/book/city?fixture=reader`);
      await page.waitForSelector('[aria-describedby="borrow-note"]', { visible: true });
      await page.$eval('button[aria-describedby="borrow-note"]', (button) => {
        button.click();
        button.click();
      });
      await page.waitForSelector('a[aria-describedby="borrow-note"][href="/reader/loans"]', { visible: true });
      assert.equal(await page.evaluate(() => window.borrowRequests), 1);
      assert.match(await page.$eval('#borrow-note', (note) => note.textContent), /2027年1月2日/);
      await page.goto(`${origin}/reader/book/city?fixture=empty`);
      await page.waitForSelector('#borrow-note', { visible: true });
      assert.match(await page.$eval('#borrow-note', (note) => note.textContent), /全部借出/);
      assert.equal(await page.$('[aria-describedby="borrow-note"]'), null);
      await page.goto(`${origin}/reader/loans?fixture=reader`);
      const readerReturn = 'button[aria-label="归还图书：围城"]';
      await page.waitForSelector(readerReturn, { visible: true });
      await page.click(readerReturn);
      await page.waitForFunction(() => document.querySelector('[role="alert"]')?.textContent.includes('暂不能归还'));
      await page.click(readerReturn);
      await page.waitForSelector(readerReturn, { hidden: true });
      await page.evaluate(() => [...document.querySelectorAll('[aria-label="筛选我的借阅"] button')].find((button) => button.textContent.includes('已归还')).click());
      await page.waitForFunction(() => new URLSearchParams(location.search).get('tab') === 'returned' && document.querySelector('[aria-label="读者借阅结果"]')?.textContent.includes('围城'));
      assert.equal(await page.evaluate(() => window.returnRequests), 2);
      if (output) await page.screenshot({ path: resolve(output, `reader-loans-${width}.png`) });
      await page.goto(`${origin}/login?fixture=login&next=%2Freader%2Freport`);
      await page.type('#login-username', 'reader');
      await page.type('#login-password', 'test-password');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => location.pathname === '/reader/report');
      assert.equal(await page.evaluate(() => window.loginRequests), 1);
      assert.match(await page.$eval('h1', (heading) => heading.textContent), /阅读记录/);
      await page.goto(`${origin}/register?fixture=register`);
      await page.type('#reg-name', '新读者');
      await page.type('#reg-student', 'TEST9999');
      await page.type('#reg-phone', '13900000000');
      await page.type('#reg-password', 'Register#2026');
      await page.type('#reg-confirm', 'Register#2026');
      await page.click('button[type="submit"]');
      await page.waitForFunction(() => location.pathname === '/reader');
      assert.equal(await page.evaluate(() => window.registerRequests), 1);
      assert.equal(await page.evaluate(() => localStorage.getItem('shiye-session-v1')), 'isolated-register-token');
      await page.goto(`${origin}/reader/report?fixture=reader`);
      const reportYear = await page.evaluate(() => new Date().getFullYear());
      await page.waitForSelector('h1', { visible: true });
      assert.match(await page.$eval('h1', (heading) => heading.textContent), new RegExp(`${reportYear} 阅读记录`));
      assert.match(await page.$eval('main', (element) => element.textContent), /本年度借阅/);
      assert.match(await page.$eval('main', (element) => element.textContent), /2[\s\S]*次/);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      if (output) await page.screenshot({ path: resolve(output, `reader-report-${width}.png`) });
      await page.goto(`${origin}/reader?fixture=admin`);
      await page.waitForFunction(() => location.pathname === '/admin/books');
      await page.goto(`${origin}/reader/story?fixture=admin`);
      await page.waitForFunction(() => location.pathname === '/admin/books');
      await page.goto(`${origin}/reader/loans?fixture=guest`);
      await page.waitForFunction(() => location.pathname === '/login' && new URLSearchParams(location.search).get('next')?.startsWith('/reader/loans'));
      await page.goto(`${origin}/reader/report?fixture=guest`);
      await page.waitForFunction(() => location.pathname === '/login' && new URLSearchParams(location.search).get('next')?.startsWith('/reader/report'));
      await page.goto(`${origin}/admin/books?fixture=reader`);
      await page.waitForFunction(() => document.body.innerText.includes('需要馆员账号'));
      assert.equal(await page.$('ul[aria-label="馆藏结果"]'), null);
    }
    await page.goto(`${origin}/admin/books`);
    const stock = 'ul[aria-label="馆藏结果"]';
    await page.waitForSelector(`${stock} li`, { visible: true });
    assert.equal(await page.$eval('button[aria-label="删除《围城》"]', (button) => button.disabled), true);
    await page.type('input[aria-label="搜索图书"]', '9787544860431');
    await page.waitForFunction((selector) => document.querySelectorAll(`${selector} li`).length === 1, {}, stock);
    assert.match(await page.$eval(stock, (list) => list.textContent), /万物简史/);
    await page.click('button[aria-label="删除《万物简史》"]');
    await page.waitForFunction(() => document.querySelector('[role="alertdialog"]') !== null);
    await page.evaluate(() => [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === '删除图书')?.click());
    await page.waitForFunction(() => document.body.innerText.includes('没有符合条件的图书'));
    await page.waitForSelector('[role="alertdialog"]', { hidden: true, timeout: 5000 });
    await page.goto(`${origin}/admin/loans`);
    const queue = 'ul[aria-label="借阅记录"]';
    const returnButton = `${queue} button[aria-label^="登记归还"]`;
    await page.waitForSelector(returnButton, { visible: true });
    assert.equal(await page.$$eval(returnButton, (buttons) => buttons.length), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (output) await page.screenshot({ path: resolve(output, `circulation-${width}.png`) });
    async function clickButton(text, root = 'body') {
      await page.evaluate((selector, label) => {
        const button = [...document.querySelectorAll(`${selector} button`)].find((item) => item.textContent.trim() === label);
        if (!button) throw new Error(`Button not found: ${label}`);
        button.click();
      }, root, text);
    }
    await clickButton('借出登记');
    const dialog = '[role="dialog"]';
    await page.waitForSelector('#borrow-reader', { visible: true });
    const submit = `${dialog} button[type="submit"]`;
    assert.equal(await page.$eval(submit, (button) => button.disabled), true);
    await page.select('#borrow-reader', 'reader-id');
    await page.select('#borrow-book', 'city');
    await page.waitForFunction((selector) => document.querySelector(`${selector} [role="alert"]`)?.textContent.includes('不能重复登记'), {}, dialog);
    assert.equal(await page.$eval(submit, (button) => button.disabled), true);
    await page.select('#borrow-book', 'history');
    await page.click(submit);
    await page.waitForSelector(dialog, { hidden: true });
    assert.equal(await page.evaluate(() => window.borrowRequests), 1);
    await page.waitForFunction((selector) => document.querySelector(selector)?.textContent.includes('万历十五年'), {}, queue);
    const overdueReturn = `${queue} button[aria-label^="登记归还：围城"]`;
    await page.$eval(overdueReturn, (button) => { button.click(); button.click(); });
    await page.waitForFunction((selector) => document.querySelector(`${selector} [role="alert"]`)?.textContent.includes('暂不能归还'), {}, queue);
    assert.equal(await page.evaluate(() => window.returnRequests), 1);
    await page.click(overdueReturn);
    await page.waitForSelector(overdueReturn, { hidden: true });
    assert.equal(await page.evaluate(() => window.returnRequests), 2);
    await page.type('input[aria-label="搜索借阅记录"]', '9787020090006');
    await page.waitForFunction((selector) => document.querySelectorAll(`${selector} li`).length === 1, {}, queue);
    assert.match(await page.$eval(queue, (list) => list.textContent), /已归还/);
    await page.goto(`${origin}/admin/readers`);
    const readerResults = 'ul[aria-label="读者结果"]';
    await page.waitForSelector(`${readerResults} li`, { visible: true });
    assert.match(await page.$eval(readerResults, (list) => list.textContent), /测试读者/);
    assert.match(await page.$eval('main', (element) => element.textContent), /未开通账号/);
    assert.equal(await page.$eval('button[aria-label="删除读者 测试读者"]', (button) => button.disabled), true);
    await page.select('select[aria-label="读者账号状态"]', 'opened');
    await page.waitForFunction(() => document.body.innerText.includes('没有符合条件的读者'));
    if (output) await page.screenshot({ path: resolve(output, `admin-readers-${width}.png`) });
    await page.goto(`${origin}/admin/stats`);
    await page.waitForSelector('h1', { visible: true });
    assert.match(await page.$eval('main', (element) => element.textContent), /馆藏总量/);
    assert.match(await page.$eval('main', (element) => element.textContent), /未开通账号/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    if (output) await page.screenshot({ path: resolve(output, `admin-stats-${width}.png`) });
    await page.close();
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(blocked, []);
  console.log('PASS: reader search and borrowing, reduced-motion story, admin circulation and error recovery; desktop/mobile widths; no external requests');
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
