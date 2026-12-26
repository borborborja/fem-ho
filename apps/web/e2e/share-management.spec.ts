import { expect, test } from '@playwright/test';
import type { components } from '@fem-ho/contracts';
import { enterAsNew, token } from './entrar.js';

type Summary = components['schemas']['ShareSummary'];

test('els límits no es perden i es pot distingir, consultar i revocar cada enllaç', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await enterAsNew(page, {
    name: 'Enllaços',
    email: 'enllacos-mobil@example.test',
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const scopes = await page.request.get('/api/v1/scopes', { headers });
  const [scope] = (await scopes.json()) as { id: string }[];
  const result = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scope!.id, title: 'Preparar la sortida al Montseny' },
  });
  const { id } = (await result.json()) as { id: string };
  const items = await page.request.post(`/api/v1/tasks/${id}/checklists`, {
    headers,
    data: { name: 'La motxilla' },
  });
  const { id: checklist_id } = (await items.json()) as { id: string };
  const listLink = await page.request.post('/api/v1/shares', { headers, data: { checklist_id } });
  const other = (await listLink.json()) as { share: Summary; token: string };
  await expect(await page.request.post(`/s/${other.token}`)).toBeOK();
  await page.goto(`/?task=${id}`);
  await page.getByTestId('task-share').click();
  const dialog = page.getByTestId('share-dialog');
  const create = dialog.getByTestId('share-create');
  const views = dialog.getByTestId('share-max-views');
  const password = dialog.getByTestId('share-password');
  const posted: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && req.url().endsWith('/api/v1/shares')) posted.push(req.url());
  });
  await views.fill('0');
  await create.click();
  await expect(dialog.getByRole('alert')).toContainText('nombre enter');
  await views.fill('3');
  await dialog.getByTestId('share-expires').fill('2020-01-01');
  await create.click();
  await expect(dialog.getByRole('alert')).toContainText('data futura');
  await dialog.getByTestId('share-expires').fill('2037-01-01');
  await password.fill('curt');
  await create.click();
  await expect(dialog.getByRole('alert')).toContainText('6');
  expect(posted).toHaveLength(0);
  await password.fill('contrasenya-de-prova');
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().endsWith('/api/v1/shares'),
  );
  await create.click();
  const { share } = (await (await saved).json()) as { share: Summary };
  expect(share).toMatchObject({ max_views: 3, has_password: true, task_id: id });
  await expect(dialog.getByTestId('share-url')).toBeVisible();
  expect(posted).toHaveLength(1);
  await page.goto('/settings');
  await page.getByTestId('settings-tab-shares').click();
  const taskLink = page.getByTestId(`share-${share.id}`);
  const list = page.getByTestId(`share-${other.share.id}`);
  await expect(taskLink).toContainText('Preparar la sortida al Montseny');
  await expect(taskLink).toContainText('0 / 3');
  await expect(taskLink).toContainText('Amb contrasenya');
  await expect(list).toContainText('La motxilla');
  await expect(list).toContainText('Accessos · 1');
  const visits = page.waitForResponse(`**/api/v1/shares/${other.share.id}/accesses`);
  await list.getByText('Últim accés').click();
  expect((await visits).status()).toBe(200);
  await expect(list.locator('details > div')).toHaveCount(1);
  await expect(list).not.toContainText(other.token);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(321);
  const revoke = list.getByTestId(`share-revoke-${other.share.id}`);
  await revoke.click();
  await expect(page.getByRole('alertdialog')).toContainText('La motxilla');
  await page.keyboard.press('Escape');
  await expect(revoke).toBeVisible();
  await page.route(
    '**/api/v1/shares/' + other.share.id,
    (route) => route.fulfill({ status: 503, body: '{}' }),
    { times: 1 },
  );
  await revoke.click();
  const confirm = page.getByTestId('share-revoke-confirm');
  await confirm.click();
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible();
  await confirm.click();
  await expect(list).toContainText('Revocat');
  await expect(revoke).toHaveCount(0);
  await expect(taskLink.getByTestId(`share-revoke-${share.id}`)).toBeVisible();
  const current = await page.request.get('/api/v1/shares/' + other.share.id, { headers });
  expect(((await current.json()) as Summary).revoked_at).toBeTruthy();
});
