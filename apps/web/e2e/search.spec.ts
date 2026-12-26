import { expect, test } from '@playwright/test';
import { enter, token } from './entrar.js';

test('la cerca tàctil pagina, actualitza una edició i descarta els resultats antics', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await enter(page);
  const headers = { authorization: `Bearer ${await token(page)}` };
  const [scope] = (await (await page.request.get('/api/v1/scopes', { headers })).json()) as {
    id: string;
  }[];
  const term = `Cistella${Date.now()}`;
  for (let i = 0; i < 4; i++) {
    await expect(
      await page.request.post('/api/v1/tasks', {
        headers,
        data: { scope_id: scope!.id, title: `${term} ${i}`, status: 'todo' },
      }),
    ).toBeOK();
  }
  // Pàgines curtes del servidor real, per verificar també el cursor sense sembrar trenta tasques.
  await page.route('**/api/v1/search?*', async (route) => {
    const url = new URL(route.request().url());
    url.searchParams.set('limit', '2');
    await route.continue({ url: url.href });
  });
  await page.getByTestId('topbar-search').click();
  const field = page.getByTestId('search-input');
  await expect(field).toBeFocused();
  await field.fill(term);
  const results = page.getByTestId('search-screen').getByText(new RegExp(term, 'u'));
  await expect(results).toHaveCount(2);
  await page.getByRole('button', { name: 'Mostra més resultats' }).click();
  await expect(results).toHaveCount(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await results.first().click();
  await page.getByTestId('task-title').fill('Títol actualitzat des de la cerca');
  await page.getByTestId('task-save').click();
  await expect(page.getByTestId('task-modal')).toBeHidden();
  await expect(results).toHaveCount(2);
  await page.getByRole('button', { name: 'Mostra més resultats' }).click();
  await expect(results).toHaveCount(3);
  await field.fill('');
  await expect(results).toHaveCount(0);
  await expect(page.getByText("No s'ha trobat res.")).toHaveCount(0);
  await page.route('**/api/v1/search?*', (route) => route.fulfill({ status: 503, json: {} }), {
    times: 1,
  });
  await field.fill(term);
  await expect(page.getByTestId('error-banner')).toBeVisible();
  await expect(page.getByText("No s'ha trobat res.")).toHaveCount(0);
  await page.getByTestId('error-retry').click();
  await expect(results).toHaveCount(2);
  await field.fill('x');
  await expect(results).toHaveCount(0);
});

test('la paleta descarta les opcions abans de prémer Enter i funciona des dels ajustos', async ({
  page,
}) => {
  await enter(page);
  const headers = { authorization: `Bearer ${await token(page)}` };
  const [scope] = (await (await page.request.get('/api/v1/scopes', { headers })).json()) as {
    id: string;
  }[];
  const title = `Despatx${Date.now()}`;
  await expect(
    await page.request.post('/api/v1/tasks', { headers, data: { scope_id: scope!.id, title } }),
  ).toBeOK();
  await page.goto('/settings');
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await page.keyboard.press('Control+k');
  const field = page.getByTestId('palette-input');
  await field.fill(title);
  await expect(page.getByRole('option', { name: title })).toBeVisible();
  await field.fill('zzzz');
  await field.press('Enter');
  await expect(page.getByTestId('task-modal')).toBeHidden();
  await expect(page.getByRole('option', { name: title })).toHaveCount(0);
  await field.fill(title);
  await page.getByRole('option', { name: title }).click();
  await expect(page.getByTestId('task-title')).toHaveValue(title);
  await page.getByTestId('task-cancel').click();
  await page.keyboard.press('?');
  await expect(page.getByTestId('shortcut-help')).toContainText('Cercar');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('shortcut-help')).toBeHidden();
});
