import { expect, test } from '@playwright/test';

/** PWA: after one online visit, the app shell and word data work with no network. */
test('works offline after the first visit', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // now controlled by the service worker
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page.getByRole('article').first()).toBeVisible(); // hsk.json fetched → runtime-cached
  await page.goto('/dictionary?q=hello');
  await expect(page.getByText(/Loading the full dictionary/)).toBeHidden({ timeout: 30_000 }); // cedict cached

  await context.setOffline(true);
  await page.goto('/');
  await expect(page.getByRole('article').first()).toBeVisible();
  await page.goto('/dictionary?q=' + encodeURIComponent('犹豫'));
  await expect(page.locator('ul li a').first()).toContainText('犹豫');
  await page.goto('/word/' + encodeURIComponent('经济'));
  await expect(page.getByRole('heading', { name: '经济' })).toBeVisible();
  await context.setOffline(false);
});

test('a new deploy takes over by itself: the open page refreshes once onto the new version', async ({ browser }, info) => {
  test.skip(info.project.name !== 'desktop');
  test.setTimeout(90_000);
  // A private copy of the built site on its own port, so changing it can't disturb other tests.
  const { cpSync, readFileSync, writeFileSync, mkdtempSync } = await import('node:fs');
  const { spawn } = await import('node:child_process');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'xuehai-deploy-'));
  cpSync('dist-e2e', dir, { recursive: true });
  const server = spawn('npx', ['vite', 'preview', '--outDir', dir, '--port', '4199', '--strictPort'], { stdio: 'ignore' });
  try {
    const base = 'http://localhost:4199';
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ }
      await new Promise((r) => setTimeout(r, 250));
    }
    const page = await (await browser.newContext()).newPage();
    await page.goto(base + '/welcome');
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload(); // now running from the saved copy
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });

    // "Deploy" a new version: the page text and the service worker both change on the server
    const idx = join(dir, 'index.html');
    writeFileSync(idx, readFileSync(idx, 'utf8').replace('</body>', '<p id="v2">new version</p></body>'));
    const sw = join(dir, 'sw.js');
    writeFileSync(sw, readFileSync(sw, 'utf8').replace(/"index\.html",revision:"[^"]+"/, '"index.html",revision:"v2"') + '\n// v2');

    const reloaded = page.waitForEvent('load', { timeout: 30_000 });
    await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())?.update(); }).catch(() => {});
    await reloaded; // the app refreshed itself, with no tap needed
    await expect(page.locator('#v2')).toHaveText('new version');
  } finally {
    server.kill();
  }
});
