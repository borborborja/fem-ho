import { test, expect } from '@playwright/test';
import { enterAsNew, token } from './entrar.js';

test.use({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' });

test('el menú de creació enfoca l’àmbit actiu i protegeix els canvis en un client', async ({
  page,
}) => {
  await enterAsNew(page, {
    name: 'Projectes al mòbil',
    email: 'projecte-mobil@example.test',
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const created = await page.request.post('/api/v1/scopes', {
    headers,
    data: { name: 'Despatx', kind: 'individual', color: '--femho-scope-2' },
  });
  await expect(created).toBeOK();
  const { id } = (await created.json()) as { id: string };
  await expect(
    await page.request.patch(`/api/v1/scopes/${id}/settings`, {
      headers,
      data: { project_noun: 'client' },
    }),
  ).toBeOK();
  await page.goto(`/?scopes=${id}`);
  await page.getByTestId('topbar-add').click();
  await page.getByRole('menuitem', { name: /Nou client/ }).click();
  const field = page.getByTestId(`new-project-${id}`);
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport();
  await expect(field).toHaveAttribute('placeholder', 'Nom del client');
  const submit = page.getByTestId(`new-project-create-${id}`);
  await expect(submit).toBeDisabled();
  await field.fill('Llibreria de la Plaça');
  await page.route('**/api/v1/projects', async (route) => {
    if (route.request().method() === 'POST') await route.fulfill({ status: 503, body: '{}' });
    else await route.continue();
  });
  await field.press('Enter');
  await expect(page.getByTestId(`project-create-error-${id}`)).toBeVisible();
  await expect(field).toHaveValue('Llibreria de la Plaça');
  await page.unroute('**/api/v1/projects');
  await submit.click();
  const row = page
    .locator('[data-testid^="project-row-"]')
    .filter({ hasText: 'Llibreria de la Plaça' });
  await expect(row).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await row.getByRole('button').click();
  await expect(page.getByRole('alertdialog')).toContainText('Llibreria de la Plaça');
  await page.keyboard.press('Escape');
  await expect(row).toBeVisible();
  await row.getByRole('button').click();
  await page.route('**/api/v1/projects/*', (route) => route.fulfill({ status: 503, body: '{}' }), {
    times: 1,
  });
  await page.getByTestId('card-delete-confirm').click();
  await expect(page.getByRole('alertdialog').getByRole('alert')).toBeVisible();
  await page.getByTestId('card-delete-confirm').click();
  await expect(row).toHaveCount(0);
  await page.getByTestId('settings-tab-shares').click();
  await page.reload();
  await expect(page.getByTestId('settings-tab-shares')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('settings-tab-shares')).toBeInViewport();
  expect(new URL(page.url()).searchParams.has('new_project')).toBe(false);
});
