import { expect, test, type Page } from '@playwright/test';
import { enterAsNew, token } from './entrar.js';

test.use({ serviceWorkers: 'block', viewport: { width: 320, height: 660 } });

async function prepare(page: Page, account: string) {
  await enterAsNew(page, {
    name: 'Organització',
    email: `${account}@example.test`,
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const scopes = await page.request.get('/api/v1/scopes', { headers });
  const [scope] = (await scopes.json()) as { id: string }[];
  const result = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scope!.id, title: 'Excursió a Núria', description: 'Sortida a les set.' },
  });
  const { id } = (await result.json()) as { id: string };
  const lists = await page.request.post(`/api/v1/tasks/${id}/checklists`, {
    headers,
    data: { name: 'Material de muntanya' },
  });
  const list = (await lists.json()) as { id: string };
  await expect(
    await page.request.post(`/api/v1/checklists/${list.id}/items`, {
      headers,
      data: { text: 'Bastons' },
    }),
  ).toBeOK();
  return { headers, task: id, list: list.id };
}

test('el convidat entra una sola vegada, marca i comenta fins que es revoca', async ({
  page,
  browser,
}, testInfo) => {
  const { headers, task } = await prepare(page, 'visitant-protegit');
  const response = await page.request.post('/api/v1/shares', {
    headers,
    data: {
      task_id: task,
      password: 'vespre',
      require_name: true,
      permission: 'comment',
      max_views: 1,
    },
  });
  const { url, share } = (await response.json()) as { url: string; share: { id: string } };
  const guest = await browser.newPage({
    locale: 'ca-ES',
    viewport: { width: 320, height: 660 },
    serviceWorkers: 'block',
  });
  try {
    await guest.goto(url);
    const password = guest.getByTestId('share-password-input');
    await password.fill('equivocada');
    await password.press('Enter');
    await expect(guest.getByRole('alert')).toBeVisible();
    await password.fill('vespre');
    await password.press('Enter');
    const name = guest.getByTestId('share-name');
    await name.fill('Marta');
    await name.press('Enter');
    await expect(guest.getByRole('heading', { name: 'Excursió a Núria' })).toBeVisible();
    const item = guest.getByRole('checkbox', { name: /Bastons/ });
    await item.click();
    await expect(item).toBeChecked();
    await item.click();
    await expect(item).not.toBeChecked();
    const comment = guest.getByTestId('share-comment');
    await guest.route('**/comments', (route) => route.fulfill({ status: 503, body: '{}' }), {
      times: 1,
    });
    await comment.fill('Jo porto els bastons.');
    await comment.press('Enter');
    await expect(guest.getByRole('alert')).toBeVisible();
    await expect(comment).toHaveValue('Jo porto els bastons.');
    await comment.press('Enter');
    await expect(guest.getByText('Jo porto els bastons.', { exact: true })).toBeVisible();
    await expect(comment).toHaveValue('');
    await expect(guest.getByText('Extern · Marta', { exact: true })).toBeVisible();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
    await guest.screenshot({ path: testInfo.outputPath('convidat.png'), fullPage: true });
    const visits = await page.request.get(`/api/v1/shares/${share.id}`, { headers });
    expect(await visits.json()).toMatchObject({ view_count: 1 });
    const conversation = await page.request.get(`/api/v1/tasks/${task}/comments`, { headers });
    expect(await conversation.json()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          body: 'Jo porto els bastons.',
          guest_name: 'Extern · Marta',
        }),
      ]),
    );
    await expect(await page.request.delete(`/api/v1/shares/${share.id}`, { headers })).toBeOK();
    await item.click();
    await expect(guest.getByRole('alert')).toBeVisible();
    await expect(item).not.toBeChecked();
    await expect(item).toBeDisabled();
  } finally {
    await guest.close();
  }
});

test('la llista es comparteix sola i en mode de lectura no ofereix accions d’edició', async ({
  page,
}) => {
  const { headers, list } = await prepare(page, 'llista-compartida');
  await page.goto(`/lists/${list}`);
  await page.getByTestId('list-share').click();
  const dialog = page.getByTestId('share-dialog');
  await expect(dialog).toContainText('Material de muntanya');
  await expect(dialog.locator('option[value="comment"]')).toHaveCount(0);
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && response.url().endsWith('/api/v1/shares'),
  );
  await dialog.getByTestId('share-create').click();
  const result = (await (await created).json()) as { url: string; share: { id: string } };
  expect(result.share).toMatchObject({ task_id: null, checklist_id: list, permission: 'view' });
  const userToken = await token(page);
  let privateCalls = 0;
  let authenticated = false;
  page.on('request', (req) => {
    const path = new URL(req.url()).pathname;
    if (path.startsWith('/api/v1/auth/')) privateCalls++;
    if (path.startsWith('/s/') && req.headers().authorization) authenticated = true;
  });
  await page.goto(result.url);
  await expect(page.getByRole('heading', { level: 1, name: 'Material de muntanya' })).toBeVisible();
  await expect(page.getByRole('checkbox')).toBeDisabled();
  await expect(page.getByText('Excursió a Núria')).toHaveCount(0);
  await expect(page.getByText('Sortida a les set.')).toHaveCount(0);
  await expect(page.getByTestId('share-comment')).toHaveCount(0);
  expect(privateCalls).toBe(0);
  expect(authenticated).toBe(false);
  expect(await token(page)).toBe(userToken);
  const info = await page.request.get(`/api/v1/shares/${result.share.id}`, { headers });
  expect(await info.json()).toMatchObject({ view_count: 1 });
});
