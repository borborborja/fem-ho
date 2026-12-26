import { expect, test, type Page } from '@playwright/test';
import { enterAsNew, token } from './entrar.js';

async function setup(page: Page, testName: string) {
  await enterAsNew(page, {
    name: 'Llistes',
    email: `llistes-${testName}@example.com`,
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const scopes = (await (await page.request.get('/api/v1/scopes', { headers })).json()) as {
    id: string;
  }[];
  const scope_id = scopes[0]!.id;
  await page.goto(`/?scopes=${scope_id}`);
  return { headers, scope_id };
}

async function start(page: Page, name: string) {
  await page.getByTestId('topbar-add').click();
  await page.getByRole('menuitem', { name: /Nova llista/ }).click();
  const dialog = page.getByTestId('new-checklist-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('checklist-name')).toBeFocused();
  await expect(dialog.getByTestId('checklist-create')).toBeDisabled();
  await dialog.getByTestId('checklist-name').fill(name);
  return dialog;
}

test('des del + es crea la llista amb la tasca, es pineja i el menú en segueix el progrés', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await setup(page, 'nova');
  const dialog = await start(page, 'Compra del mercat');
  await expect(dialog.getByTestId('checklist-new-task')).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByTestId('checklist-create').click();
  const list = page.getByTestId('list-screen');
  await expect(list.getByRole('heading')).toHaveText('Compra del mercat');
  await expect(list.getByTestId('list-breadcrumb')).toHaveText('Compra del mercat');
  await list.getByTestId('list-pin').click();
  await expect(list.getByTestId('list-pin')).toHaveAttribute('aria-pressed', 'true');
  await list.getByTestId('list-add').fill('Taronges');
  await list.getByTestId('list-add-submit').click();
  await expect(list.getByTestId('list-add')).toBeFocused();
  await expect(list.getByTestId('list-progress')).toHaveText('0 de 1 fets');
  await list.getByRole('checkbox').click();
  await expect(list.getByTestId('list-progress')).toHaveText('1 de 1 fets');
  await list.getByTestId('list-unpin-prompt').getByText('Mantenir').click();
  await page.getByTestId('topbar-pinned').click();
  const pinned = page.getByRole('menuitem', { name: /Compra del mercat/ });
  await expect(pinned).toContainText('1 de 1 fets');
  await expect(pinned).not.toContainText('Compra del mercat · Compra del mercat');
  await page.keyboard.press('Escape');
  await list.getByTestId('list-rename').click();
  await list.getByLabel('Nom de la llista').fill('Fruita de temporada');
  await list.getByLabel('Nom de la llista').press('Enter');
  await expect(list.getByRole('heading')).toHaveText('Fruita de temporada');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await list.getByTestId('list-breadcrumb').click();
  await page.locator('[data-testid^="task-checklist-pin-"]').click();
  await expect(page.locator('[data-testid^="task-checklist-pin-"]')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await page.getByTestId('task-cancel').click();
  await expect(list.getByTestId('list-pin')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('topbar-pinned').click();
  await expect(page.getByTestId('pinned-empty')).toBeVisible();
});

test('la llista es pot crear dins d’una tasca existent i els ítems es poden corregir', async ({
  page,
}) => {
  const { headers, scope_id } = await setup(page, 'existent');
  const task = (await (
    await page.request.post('/api/v1/tasks', {
      headers,
      data: { scope_id, title: 'Preparar la sortida' },
    })
  ).json()) as { id: string };
  const dialog = await start(page, 'Motxilla');
  await dialog.getByTestId('checklist-existing').click();
  await dialog.getByTestId('checklist-task').selectOption(task.id);
  await dialog.getByTestId('checklist-create').click();
  await expect(page.getByTestId('list-breadcrumb')).toHaveText('Preparar la sortida');
  const field = page.getByTestId('list-add');
  await field.fill('Virolles');
  await field.press('Enter');
  const title = page.getByTestId('item-title');
  await title.press('F2');
  await page.getByTestId('item-title-input').fill('Cantimplora');
  await page.getByTestId('item-title-input').press('Enter');
  await expect(title).toHaveText('Cantimplora');
  await title.hover();
  await page.getByRole('button', { name: 'Esborra l’ítem' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Cantimplora');
  await page.getByTestId('card-delete-confirm').click();
  await expect(title).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('list-progress')).toHaveText('0 de 0 fets');
});

test('un error conserva el text i una resposta tardana no esborra l’ítem següent', async ({
  page,
}) => {
  await setup(page, 'lent');
  const dialog = await start(page, 'Feines de casa');
  await dialog.getByTestId('checklist-create').click();
  const field = page.getByTestId('list-add');
  await field.fill('Estendre');
  await page.route('**/api/v1/checklists/*/items', (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('servidor');
  await expect(field).toHaveValue('Estendre');
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route(
    '**/api/v1/checklists/*/items',
    async (route) => {
      await gate;
      await route.continue();
    },
    { times: 1 },
  );
  await field.press('Enter');
  await expect(page.getByTestId('list-add-submit')).toBeDisabled();
  await field.fill('Recollir la roba');
  resume();
  await expect(page.getByTestId('item-title')).toHaveText('Estendre');
  await expect(field).toHaveValue('Recollir la roba');
  await field.press('Enter');
  await expect(page.getByTestId('item-title')).toHaveCount(2);
});

test('si es perd la lectura posterior al desat només es reintenta obrir la llista', async ({
  page,
}) => {
  const { headers, scope_id } = await setup(page, 'reintent');
  const dialog = await start(page, 'Llibres');
  let requests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/v1/tasks' && request.method() === 'POST')
      requests++;
  });
  await page.route('**/api/v1/tasks/*/checklists', (route) => route.fulfill({ status: 503 }), {
    times: 1,
  });
  await dialog.getByTestId('checklist-create').click();
  await expect(dialog.getByRole('alert')).toContainText('La llista s’ha desat');
  await dialog.getByTestId('checklist-create').click();
  await expect(page.getByTestId('list-breadcrumb')).toHaveText('Llibres');
  expect(requests).toBe(1);
  const result = (await (
    await page.request.get(`/api/v1/tasks?scope_id=${scope_id}`, { headers })
  ).json()) as { data: { title: string }[] };
  expect(result.data.filter((row) => row.title === 'Llibres')).toHaveLength(1);
});
