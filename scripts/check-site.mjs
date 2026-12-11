import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright-core';
import {loadCurriculum} from './curriculum.cjs';

const base = new URL(process.env.HANDBOOK_TEST_URL || 'http://127.0.0.1:4173/');
const target = path => new URL(path.replace(/^\//, ''), base).href;
const topics = loadCurriculum(process.cwd()).flatMap(chapter => chapter.topics).filter(topic => topic.href);
const browser = await chromium.launch(process.env.CHROME_PATH
  ? {executablePath: process.env.CHROME_PATH}
  : {channel: 'chrome'});
const page = await browser.newPage({viewport: {width: 1440, height: 960}});
page.setDefaultTimeout(8000);
await page.addInitScript(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async value => {window.copiedHandbookCode = value;}},
  });
});
const errors = [];
const externalRequests = new Set();
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
  if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== base.origin) {
    externalRequests.add(request.url());
  }
});
async function visit(path) {
  const response = await page.goto(target(path));
  assert.equal(response.status(), 200, path);
}
async function waitText(locator, text) {
  await locator.getByText(text, {exact: false}).first().waitFor();
}
const graph = '.docusaurus-mermaid-container svg';
const keyMoments = new Set();

try {
  for (const item of [{href: '/', title: '从前端到全栈'}, {href: '/guide/', title: '阅读指南'},
    {href: '/glossary/', title: '术语索引'}, ...topics]) {
    await visit(item.href);
    await waitText(page.locator('main'), item.title);
    assert.equal(await page.locator('main h1').count(), 1, item.href);
    if (item.docId) {
      assert.equal(await page.locator('main h1').innerText(), item.title);
      assert.equal(await page.locator('.lesson-meta').count(), 1, item.href);
      assert.equal(await page.locator('.menu__link--active[aria-current="page"]').count(), 1, item.href);
      assert.ok(await page.locator('.table-of-contents a').count(), item.href);
      const source = readFileSync(`docs/${item.file}`, 'utf8');
      const diagrams = (source.match(/^~~~mermaid$/gm) ?? []).length;
      if (diagrams) {
        await page.locator(graph).nth(diagrams - 1).waitFor();
        keyMoments.add(item.href);
      }
      assert.equal(await page.locator(graph).count(), diagrams, item.href);
    }
  }
  console.log(`全部 ${topics.length + 3} 个内容页面和 ${keyMoments.size} 张 Mermaid 图正常渲染（站内链接由生产构建校验）`);

  await visit('/');
  await page.locator('.chapter-block:has(#chapter-14) summary').click();
  await waitText(page.locator('.chapter-block:has(#chapter-14)'), '家庭媒体系统');
  assert.equal(await page.locator('.chapter-block:has(#chapter-14) details a').count(), 0);
  await page.locator('.navbar').getByRole('link', {name: '术语索引'}).click();
  await page.getByRole('searchbox', {name: '筛选术语'}).fill('Idempotence');
  await waitText(page.locator('.glossary-list'), '幂等、业务标识与重复执行');

  await visit('/concurrency/idempotency/');
  await page.getByRole('button', {name: '标记已读'}).click();
  await page.reload();
  await page.getByRole('button', {name: /已读 · 点击撤销/}).waitFor();
  await page.getByRole('button', {name: /已读 · 点击撤销/}).click();
  await page.getByRole('button', {name: '标记已读'}).click();
  await visit('/');
  await waitText(page.locator('.reading-progress'), '已读 1 /');
  await page.getByRole('button', {name: '清空进度'}).click();
  await waitText(page.locator('.reading-progress'), '已读 0 /');
  await visit('/concurrency/idempotency/');
  await page.locator('.pagination-nav__link--next').click();
  assert.equal(new URL(page.url()).pathname, new URL(target('/concurrency/locking-strategies/')).pathname);
  await page.goBack();
  assert.equal(new URL(page.url()).pathname, new URL(target('/concurrency/idempotency/')).pathname);
  const themeButton = page.locator('.navbar button[class*="toggleButton"]');
  if (await page.locator('html').getAttribute('data-theme-choice') === 'system') await themeButton.click();
  await themeButton.click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  for (const href of keyMoments) {
    await visit(href);
    await page.locator(graph).waitFor();
  }
  await page.reload();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await themeButton.click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await visit('/database/transactions/');
  const copy = page.getByRole('button', {name: /复制.*代码|代码.*复制/}).first();
  await copy.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.copiedHandbookCode?.includes('CREATE TEMP TABLE handbook_stock'));
  console.log('桌面目录、篇章折叠、术语筛选、上下篇、返回刷新、主题、代码复制与阅读进度已验证');

  const search = page.locator('.navbar__search-input');
  for (const [word, href] of [
    ['幂等', '/concurrency/idempotency/'], ['Idempotence', '/concurrency/idempotency/'],
    ['Docker', '/docker/containers-and-images/'], ['事务', '/database/transactions/'],
    ['丢失更新', '/concurrency/race-conditions/'],
  ]) {
    await visit('/');
    await page.keyboard.press('ControlOrMeta+k');
    await page.waitForFunction(() => document.activeElement?.classList.contains('navbar__search-input'));
    await search.fill(word);
    await page.locator('[class*="suggestion_"]').first().waitFor();
    await visit(`/search/?q=${encodeURIComponent(word)}`);
    const destination = new URL(target(href)).pathname.replace(/\/$/, '');
    const hit = page.locator(`article a[href^="${destination}"]`).first();
    await hit.click();
    await page.waitForURL(url => url.pathname.replace(/\/$/, '') === destination);
  }
  console.log('中文、英文及正文关键词均能从全文搜索进入目标页面');

  await visit('/concurrency/idempotency/');
  const lab = page.getByRole('region', {name: '幂等实验'});
  const press = (region, name) => region.getByRole('button', {name, exact: true}).click();
  await press(lab, '提交并丢失响应');
  await press(lab, '重试原参数');
  await waitText(lab.getByRole('status'), '已落库订单 2 笔');
  await lab.getByLabel('Key 策略').selectOption('intent');
  await press(lab, '提交并丢失响应');
  await press(lab, '重试原参数');
  await press(lab, '提交');
  await waitText(lab.getByRole('status'), '已落库订单 1 笔');
  await press(lab, '提交新意图（同参数）');
  await press(lab, '同一意图改为两件');
  await waitText(lab.getByRole('status'), '已落库订单 2 笔');
  await waitText(lab.getByRole('region', {name: '执行日志'}), '409，参数冲突');
  await press(lab, '重置');
  await waitText(lab.getByRole('status'), '已落库订单 0 笔');

  await visit('/concurrency/race-conditions/');
  const stock = page.getByRole('region', {name: '并发库存实验'});
  for (let step = 0; step < 4; step++) await press(stock, '下一步');
  await waitText(stock.getByRole('status'), '超卖 1 件');
  await stock.getByLabel('执行方式').selectOption('atomic');
  await press(stock, '下一步');
  await press(stock, '下一步');
  await waitText(stock.getByRole('status'), '成交 1 件 · 超卖 0 件');
  await stock.getByLabel('初始库存').selectOption('0');
  await stock.getByLabel('顾客数').selectOption('3');
  for (let step = 0; step < 3; step++) await press(stock, '下一步');
  await waitText(stock.getByRole('status'), '成交 0 件');
  await press(stock, '重置');
  await waitText(stock.getByRole('status'), '步骤 0 / 3');

  await visit('/docker/containers-and-images/');
  const docker = page.getByRole('region', {name: 'Docker 容器实验'});
  await press(docker, '构建镜像');
  await press(docker, '模拟占用 4380');
  await press(docker, '运行容器');
  await press(docker, '发布端口');
  await waitText(docker.getByRole('region', {name: '执行日志'}), '发布失败');
  await press(docker, '释放模拟占用');
  await press(docker, '发布端口');
  await waitText(docker.getByRole('status'), '端口已发布 4380');
  await press(docker, '写一条记录');
  await press(docker, '删除容器');
  await press(docker, '运行容器');
  await waitText(docker.getByRole('status'), '容器可见记录 0 条');
  await press(docker, '删除容器');
  await docker.getByLabel('挂载命名卷').check();
  await docker.getByLabel('宿主端口').selectOption('4381');
  await press(docker, '运行容器');
  await press(docker, '发布端口');
  await press(docker, '写一条记录');
  await press(docker, '删除容器');
  await press(docker, '运行容器');
  await waitText(docker.getByRole('status'), '容器可见记录 1 条 · 卷记录 1 条');
  await press(docker, '重置');
  await waitText(docker.getByRole('status'), '镜像未构建');
  console.log('三项实验的实际按钮、日志、边界状态与重置已验证');

  await page.setViewportSize({width: 390, height: 844});
  for (const href of ['/', ...topics.map(topic => topic.href)]) {
    await visit(href);
    if (keyMoments.has(href)) await page.locator(graph).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), href + ' 横向溢出');
  }
  await page.getByRole('button', {name: '本页总览'}).click();
  await page.locator('.table-of-contents a').first().waitFor();
  await page.locator('.navbar__toggle').click();
  await page.locator('.navbar-sidebar--show').waitFor();
  console.log('390px 窄屏课程排版、目录、折叠的页内导航已验证');

  const touch = await browser.newContext({hasTouch: true});
  try {
    const reader = await touch.newPage();
    reader.on('pageerror', error => errors.push(error.message));
    for (const [width, height] of [[360, 800], [820, 1180], [1024, 768], [1180, 820]]) {
      await reader.setViewportSize({width, height});
      for (const href of ['/', '/database/transactions/', '/concurrency/idempotency/', '/docker/containers-and-images/']) {
        const response = await reader.goto(target(href));
        assert.equal(response.status(), 200, href);
        if (keyMoments.has(href)) await reader.locator(graph).waitFor();
        assert.ok(await reader.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}px ${href} 横向溢出`);
      }
      const toc = reader.getByRole('button', {name: '本页总览'});
      await toc.tap();
      await reader.locator('.theme-doc-toc-mobile .table-of-contents a').first().waitFor();
      if (width >= 997) {
        assert.equal(await reader.locator('.theme-doc-toc-desktop').isVisible(), false);
        assert.ok(await reader.locator('.theme-doc-markdown').evaluate(el => el.clientWidth >= 700));
      }
      const build = reader.getByRole('button', {name: '构建镜像'});
      assert.ok((await build.boundingBox()).height >= 44);
      await build.tap();
      await reader.getByText(/镜像已构建/).first().waitFor();
      const end = reader.getByRole('button', {name: '重置'});
      await end.tap();
      await reader.getByText(/镜像未构建/).first().waitFor();
      const copyOnTouch = reader.getByRole('button', {name: /复制.*代码|代码.*复制/}).first();
      assert.equal(await copyOnTouch.evaluate(el => getComputedStyle(el).opacity), '1');
    }
    console.log('手机、平板竖屏及横屏的触屏目标、折叠目录、阅读宽度和实验均通过检查');
  } finally {
    await touch.close();
  }
  assert.deepEqual([...externalRequests], []);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
