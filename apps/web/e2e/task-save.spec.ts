import { expect, test, type Page } from '@playwright/test';
import type { components } from '@fem-ho/contracts';
import { enterAsNew, token } from './entrar.js';

type Task = components['schemas']['Task'];

async function setup(page: Page, testName: string) {
  await enterAsNew(page, {
    name: 'Edició de tasques',
    email: `task-save-${testName}@example.com`,
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const response = await page.request.get('/api/v1/scopes', { headers });
  expect(response.ok()).toBe(true);
  const scopes = (await response.json()) as components['schemas']['Scope'][];
  return { headers, scopes };
}

test("la tasca delegada neix a l'àmbit i al projecte del tauler amb tots els camps", async ({
  page,
}) => {
  const { headers } = await setup(page, 'create');
  await expect(
    await page.request.patch('/api/v1/auth/me', { headers, data: { timezone: 'Europe/Madrid' } }),
  ).toBeOK();
  const scopeResponse = await page.request.post('/api/v1/scopes', {
    headers,
    data: { name: 'Feina delegada', color: '--plou-blue' },
  });
  expect(scopeResponse.status()).toBe(201);
  const scope = (await scopeResponse.json()) as components['schemas']['Scope'];
  const agent = await page.request.post('/api/v1/ai/agents', {
    headers,
    data: { name: 'Agent de proves' },
  });
  expect(agent.status()).toBe(201);
  const project = await page.request.post('/api/v1/projects', {
    headers,
    data: { scope_id: scope.id, name: 'Projecte de proves' },
  });
  expect(project.status()).toBe(201);
  const { id: projectId } = (await project.json()) as { id: string };
  const taskType = await page.request.post('/api/v1/task-types', {
    headers,
    data: { scope_id: scope.id, name: 'Revisió' },
  });
  expect(taskType.status()).toBe(201);
  const { id: taskTypeId } = (await taskType.json()) as { id: string };
  const settings = await page.request.patch(`/api/v1/scopes/${scope.id}/settings`, {
    headers,
    data: { task_types_enabled: true, task_type_required: true },
  });
  expect(settings.ok()).toBe(true);

  await page.goto(`/?projects=${projectId}`);
  await page.getByTestId('full-edit-todo').click();
  await expect(page.getByTestId('task-scope')).toHaveValue('');
  await expect(page.getByTestId('task-save')).toBeDisabled();
  await page.getByTestId('task-scope').selectOption(scope.id);
  await expect(page.getByTestId('task-project')).toHaveValue(projectId);
  await page.getByTestId('task-cancel').click();
  await page.getByTestId('task-discard').click();

  await page.goto(`/?scopes=${scope.id}&projects=${projectId}`);
  await page.getByTestId('ai-board-toggle').click();
  await page.getByTestId('ai-new-task-todo').click();
  await expect(page.getByTestId('task-scope')).toHaveValue(scope.id);
  await expect(page.getByTestId('task-project')).toHaveValue(projectId);
  await page.getByTestId('task-title').fill('Preparar el proper lliurament');
  await page.getByTestId('task-description').fill('Una descripció per al projecte');
  await page.getByTestId('task-due-date').fill('2031-05-04');
  await page.getByTestId('task-due-time').fill('09:35');
  await page.getByTestId('task-deadline').fill('2031-05-05');
  await page.getByTestId('task-recurrence-weekly').click();
  await page.getByTestId('task-recurrence-completion').check();
  await page.getByTestId('task-ai-instructions').fill('Revisa primer les notes del projecte.');
  await page.getByTestId('task-type-select').selectOption(taskTypeId);
  const createdRequest = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/tasks' &&
      response.request().method() === 'POST',
  );
  await page.getByTestId('task-save').click();
  const created = await createdRequest;
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as Task;
  await expect(page.getByTestId('task-modal')).toHaveCount(0);
  await expect(page.getByTestId(`task-${id}`)).toBeVisible();

  const stored = await page.request.get(`/api/v1/tasks/${id}`, { headers });
  expect(stored.ok()).toBe(true);
  expect(await stored.json()).toMatchObject({
    scope_id: scope.id,
    project_id: projectId,
    task_type_id: taskTypeId,
    status: 'todo',
    ai_mode: 'delegated',
    title: 'Preparar el proper lliurament',
    description: 'Una descripció per al projecte',
    due_date: '2031-05-04',
    due_time: '09:35',
    deadline: '2031-05-05T21:59:59.999Z',
    rrule: 'FREQ=WEEKLY',
    recurrence_mode: 'completion',
    ai_instructions: 'Revisa primer les notes del projecte.',
  });
});

test("editar el títol conserva les instruccions i l'instant exacte de la data límit", async ({
  page,
}) => {
  const { headers, scopes } = await setup(page, 'edit');
  await expect(
    await page.request.patch('/api/v1/auth/me', { headers, data: { timezone: 'Europe/Madrid' } }),
  ).toBeOK();
  const created = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scopes[0]!.id, title: 'Títol anterior' },
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as Task;
  const url = `/api/v1/tasks/${id}`;
  const deadline = '2031-05-05T23:37:15.000Z';
  const seeded = await page.request.patch(url, {
    headers,
    data: { ai_mode: 'assisted', ai_instructions: 'Text existent', deadline },
  });
  expect(seeded.ok()).toBe(true);

  await page.goto('/');
  await page.getByTestId(`task-${id}`).getByText('Títol anterior').click();
  await expect(page.getByTestId('task-deadline')).toHaveValue('2031-05-06');
  await expect(page.getByTestId('task-ai-instructions')).toHaveValue('Text existent');
  const concurrent = await page.request.patch(url, {
    headers,
    data: { ai_instructions: 'Text actualitzat' },
  });
  expect(concurrent.ok()).toBe(true);
  await page.getByTestId('task-title').fill('Títol corregit');
  await page.getByTestId('task-save').click();
  await expect(page.getByTestId('task-modal')).toHaveCount(0);
  const edited = await page.request.get(url, { headers });
  expect(await edited.json()).toMatchObject({
    title: 'Títol corregit',
    deadline,
    ai_instructions: 'Text actualitzat',
  });

  await page.getByTestId(`task-${id}`).getByText('Títol corregit').click();
  await expect(page.getByTestId('task-ai-instructions')).toHaveValue('Text actualitzat');
  await page.getByTestId('task-ai-instructions').clear();
  await page.getByTestId('task-save').click();
  await expect(page.getByTestId('task-modal')).toHaveCount(0);
  const cleared = await page.request.get(url, { headers });
  expect(await cleared.json()).toMatchObject({ deadline, ai_instructions: null });

  await page.getByTestId(`task-${id}`).getByText('Títol corregit').click();
  await page.getByTestId('task-title').fill('Títol sense desar');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('task-discard')).toBeVisible();
  await expect(page.getByTestId('task-title')).toHaveValue('Títol sense desar');
  await page.getByTestId('task-discard').click();
  await expect(page.getByTestId('task-modal')).toHaveCount(0);
  await expect(page.getByTestId(`task-${id}`).getByText('Títol corregit')).toBeVisible();
});

test('la data límit pot caure en un altre dia UTC i es pot treure sense canviar la data de feina', async ({
  page,
}) => {
  const { headers, scopes } = await setup(page, 'deadline');
  await expect(
    await page.request.patch('/api/v1/auth/me', {
      headers,
      data: { timezone: 'America/New_York' },
    }),
  ).toBeOK();
  const response = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scopes[0]!.id, title: 'Revisió', due_date: '2027-03-10' },
  });
  const { id } = (await response.json()) as Task;
  for (const [before, after, instant] of [
    ['', '2027-03-14', '2027-03-15T03:59:59.999Z'],
    ['2027-03-14', '', null],
  ] as const) {
    await page.goto(`/?task=${id}`);
    const field = page.getByTestId('task-deadline');
    await expect(field).toHaveValue(before);
    await field.fill(after);
    await page.getByTestId('task-save').click();
    await expect(page.getByTestId('task-modal')).toHaveCount(0);
    const saved = await page.request.get(`/api/v1/tasks/${id}`, { headers });
    expect(await saved.json()).toMatchObject({ deadline: instant, due_date: '2027-03-10' });
  }
});

test("l'afegida ràpida del tauler desa el mode d'IA que indica el sigil", async ({ page }) => {
  const { headers, scopes } = await setup(page, 'quick');
  await page.goto(`/?scopes=${scopes[0]!.id}`);
  const input = page.getByTestId('quick-add-todo').getByRole('combobox');
  await input.fill('Preparar el recompte !ia');
  const createdRequest = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/tasks' &&
      response.request().method() === 'POST',
  );
  await input.press('Enter');
  const created = await createdRequest;
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as Task;
  const stored = await page.request.get(`/api/v1/tasks/${id}`, { headers });
  expect(await stored.json()).toMatchObject({
    title: 'Preparar el recompte',
    ai_mode: 'delegated',
  });
});

test('un formulari nou demana el títol i conserva les dades quan el servidor falla', async ({
  page,
}) => {
  const { scopes } = await setup(page, 'retry');
  await page.goto(`/?scopes=${scopes[0]!.id}`);
  await page.getByTestId('full-edit-inbox').click();
  const modal = page.getByTestId('task-modal');
  for (const control of ['task-new-subtask', 'task-new-checklist', 'task-comments', 'task-share']) {
    await expect(modal.getByTestId(control)).toHaveCount(0);
  }
  await modal.getByTestId('task-save').click();
  const input = modal.getByTestId('task-title');
  await expect(input).toBeFocused();
  await expect(modal.getByRole('alert')).toContainText('títol');
  await input.fill('Arribar a temps');
  await page.route('**/api/v1/tasks', (route) => route.fulfill({ status: 503 }), { times: 1 });
  await modal.getByTestId('task-save').click();
  await expect(modal.getByRole('alert')).toContainText('servidor');
  await expect(input).toHaveValue('Arribar a temps');
  await page.keyboard.press('Escape');
  const dialog = page.getByTestId('task-confirm-close');
  await expect(dialog).toContainText('canvis sense desar');
  await expect(page.getByTestId('task-keep-editing')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(input).toHaveValue('Arribar a temps');
  await input.press('Control+Enter');
  await expect(modal).toHaveCount(0);
  await expect(page.getByTestId('inbox-rail')).toContainText('Arribar a temps');
});

test('la fitxa i la compartició caben al mòbil i Escape només tanca el diàleg actiu', async ({
  page,
}) => {
  const { scopes, headers } = await setup(page, 'mobile');
  const response = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scopes[0]!.id, title: 'Visita al despatx' },
  });
  const task = (await response.json()) as Task;
  await page.setViewportSize({ width: 320, height: 590 });
  await page.goto(`/?task=${task.id}`);
  const modal = page.getByTestId('task-modal');
  await expect(modal.getByTestId('task-save')).toBeInViewport();
  expect(
    await modal
      .locator('.task-editor')
      .evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeLessThanOrEqual(1);
  await modal.getByTestId('task-share').click();
  const share = page.getByTestId('share-dialog');
  await expect(share).toBeVisible();
  expect(
    await share.evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await expect(share).toHaveCount(0);
  await expect(modal).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
});

test('compartir respecta el final del dia al perfil i permet recuperar una còpia fallida', async ({
  page,
}) => {
  const { headers, scopes } = await setup(page, 'share');
  await expect(
    await page.request.patch('/api/v1/auth/me', { headers, data: { timezone: 'Europe/Madrid' } }),
  ).toBeOK();
  const response = await page.request.post('/api/v1/tasks', {
    headers,
    data: { scope_id: scopes[0]!.id, title: 'Compartir una visita' },
  });
  const task = (await response.json()) as Task;
  await page.goto(`/?task=${task.id}`);
  await page.getByTestId('task-share').click();
  await page.getByTestId('share-expires').fill('2031-07-14');
  const sent = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === '/api/v1/shares' && request.method() === 'POST',
  );
  await page.getByTestId('share-create').click();
  expect((await sent).postDataJSON()).toMatchObject({ expires_at: '2031-07-14T21:59:59.999Z' });
  await expect(page.getByTestId('share-url')).toHaveValue(/^https?:\/\/[^/]+\/s\//);
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }),
  );
  await page.getByTestId('share-copy').click();
  await expect(page.getByTestId('share-dialog').getByRole('alert')).toContainText('manualment');
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async () => {} },
      configurable: true,
    }),
  );
  await page.getByTestId('share-copy').click();
  await expect(page.getByTestId('share-copy')).toHaveText('Copiat');
  await expect(page.getByTestId('share-dialog').getByRole('alert')).toHaveCount(0);
});

test('la tipologia obligatòria es pot triar i autocompletar a totes les entrades', async ({
  page,
}) => {
  const { headers, scopes } = await setup(page, 'tipologia');
  const scope_id = scopes[0]!.id;
  const response = await page.request.post('/api/v1/task-types', {
    headers,
    data: { scope_id, name: 'Reunió' },
  });
  await expect(response).toBeOK();
  const { id: task_type_id } = (await response.json()) as { id: string };
  await expect(
    await page.request.patch(`/api/v1/scopes/${scope_id}/settings`, {
      headers,
      data: { task_types_enabled: true, task_type_required: true },
    }),
  ).toBeOK();

  const field = page.getByTestId('quick-add-inbox').first().getByRole('combobox');
  const created = () =>
    page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST',
    );
  const save = async (title: string, click: () => Promise<void>) => {
    const request = created();
    await click();
    const response = await request;
    expect(response.status()).toBe(201);
    expect(await response.json()).toMatchObject({ scope_id, task_type_id, title });
  };
  await page.goto(`/?scopes=${scope_id}`);
  await field.fill('Preparar el dinar');
  await field.press('Enter');
  const picker = page.getByTestId('quick-add-types').getByRole('button', { name: 'Reunió' });
  await expect(picker).toBeVisible();
  await expect(field).toHaveValue('Preparar el dinar');
  await save('Preparar el dinar', () => picker.click());
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('');
  await page.getByTestId('full-edit-inbox').click();
  await page.getByTestId('task-title').fill('Revisar el programa');
  const type = page.getByTestId('task-type-select');
  await expect(type).toHaveAttribute('required', '');
  await page.getByTestId('task-save').click();
  await expect(type).toBeFocused();
  await expect(page.getByTestId('task-modal').getByRole('alert')).toContainText(
    'Tria una tipologia',
  );
  await type.selectOption(task_type_id);
  await save('Revisar el programa', () => page.getByTestId('task-save').click());

  await page.goto(`/calendar?scopes=${scope_id}&date=2027-01-03&view=day`);
  await field.fill('Visitar el local $reu');
  await expect(page.getByRole('option', { name: 'Reunió' })).toBeVisible();
  await field.press('Enter');
  await expect(field).toHaveValue('Visitar el local $Reunió ');
  await save('Visitar el local', () => field.press('Enter'));

  await page.goto('/dashboard');
  const summary = page.getByTestId('dashboard-screen').getByRole('combobox');
  await summary.fill('Trucar al restaurant');
  await summary.press('Enter');
  await page.getByTestId(`quick-add-scope-${scope_id}`).click();
  await save('Trucar al restaurant', () => picker.click());
  await expect(summary).toHaveValue('');
});

test('si l’àmbit canvia mentre escrius, la tasca es recupera amb les tipologies noves', async ({
  page,
}) => {
  const { headers, scopes } = await setup(page, 'tipologia-nova');
  const scope_id = scopes[0]!.id;
  const settings = page.waitForResponse('**/api/v1/scopes/settings');
  const types = page.waitForResponse('**/api/v1/task-types');
  await page.goto(`/?scopes=${scope_id}`);
  const field = page.getByTestId('quick-add-inbox').getByRole('combobox');
  await field.fill('Explicar la proposta');
  await Promise.all([settings, types]);
  const created = await page.request.post('/api/v1/task-types', {
    headers,
    data: { scope_id, name: 'Presentació' },
  });
  await expect(created).toBeOK();
  const { id } = (await created.json()) as { id: string };
  await expect(
    await page.request.patch(`/api/v1/scopes/${scope_id}/settings`, {
      headers,
      data: { task_types_enabled: true, task_type_required: true },
    }),
  ).toBeOK();
  const submit = () =>
    page.waitForResponse(
      (r) => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST',
    );
  const refused = submit();
  await field.press('Enter');
  expect((await refused).status()).toBe(422);
  const choice = page.getByTestId('quick-add-types').getByRole('button', { name: 'Presentació' });
  await expect(choice).toBeVisible();
  await expect(field).toHaveValue('Explicar la proposta');
  const saved = submit();
  await choice.click();
  const response = await saved;
  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({
    scope_id,
    task_type_id: id,
    title: 'Explicar la proposta',
  });
  await expect(field).toHaveValue('');
});
