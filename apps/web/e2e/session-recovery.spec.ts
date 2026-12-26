import { expect, test } from '@playwright/test';
import { enter } from './entrar.js';

// Aquí l'error ve de les dues rutes de Playwright. Si el worker de la PWA pren
// el control entremig, la creació pot arribar al servidor real i saltar-se el 401.
test.use({ serviceWorkers: 'block' });

test('un refresc temporalment indisponible conserva la sessió i el text per reintentar', async ({
  page,
}, testInfo) => {
  await enter(page);
  const original = await page.evaluate(() => localStorage.getItem('femho.tokens'));
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 503, body: '{}' }));
  await page.route('**/api/v1/tasks', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({ status: 401, body: '{}' })
      : route.continue(),
  );

  const scope = await page.locator('[data-testid="scope-chips"] button').first().innerText();
  const title = `Auditoria de recuperació de sessió ${Date.now()}`;
  const text = `#${scope} ${title}`;
  const field = page.locator('input[role="combobox"]').first();
  await field.fill(text);
  await field.press('Escape');
  const refresh = page.waitForResponse('**/api/v1/auth/refresh');
  await field.press('Enter');

  expect((await refresh).status()).toBe(503);
  await expect(page.getByTestId('quickadd-error')).toBeVisible();
  await expect(field).toHaveValue(text);
  await expect(page.getByTestId('inbox-rail')).not.toContainText(title);
  await expect(page.locator('[data-testid="topbar"]')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('femho.tokens'))).toBe(original);
  await page.screenshot({ path: testInfo.outputPath('sessio-conservada.png'), fullPage: true });

  await page.unroute('**/api/v1/tasks');
  await page.unroute('**/api/v1/auth/refresh');
  await field.press('Enter');
  await expect(page.locator('[data-testid="inbox-rail"]')).toContainText(title);
  await expect(field).toHaveValue('');
});

test('un rebuig tardà permet recuperar la tasca anterior sense perdre la següent', async ({
  page,
}) => {
  await enter(page);
  const scope = await page.locator('[data-testid="scope-chips"] button').first().innerText();
  const first = `Primera tasca ${Date.now()}`;
  const second = `Segona tasca ${Date.now()}`;
  const box = page.getByTestId('quick-add-inbox').first();
  const field = box.getByRole('combobox');
  let rejectFirst!: () => void;
  const waiting = new Promise<void>((resolve) => {
    rejectFirst = resolve;
  });
  await page.route('**/api/v1/tasks', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await waiting;
    await route.fulfill({ status: 422, body: '{}' });
  });
  await field.fill(`#${scope} ${first}`);
  const request = page.waitForRequest(
    (req) => req.method() === 'POST' && req.url().endsWith('/api/v1/tasks'),
  );
  await field.press('Enter');
  await request;
  await field.fill(`#${scope} ${second}`);
  rejectFirst();
  const draft = box.getByTestId('quick-add-recover');
  await expect(draft).toContainText(first);
  await expect(field).toHaveValue(`#${scope} ${second}`);
  await page.unroute('**/api/v1/tasks');
  await page.reload();
  await expect(field).toHaveValue(`#${scope} ${second}`);
  await expect(draft).toContainText(first);
  await draft.click();
  await expect(field).toHaveValue(`#${scope} ${first}`);
  await expect(draft).toContainText(second);
  await draft.click();
  await expect(field).toHaveValue(`#${scope} ${second}`);
  await field.press('Enter');
  await expect(page.getByTestId('inbox-rail')).toContainText(second);
  await draft.click();
  await expect(field).toHaveValue(`#${scope} ${first}`);
  await expect(draft).toHaveCount(0);
  await field.press('Enter');
  await expect(page.getByTestId('inbox-rail')).toContainText(first);
  await expect(field).toHaveValue('');
});
