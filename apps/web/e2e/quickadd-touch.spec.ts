import { expect, test } from '@playwright/test';
import { enter } from './entrar.js';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 680 } });

test('els suggeriments es poden tocar sense amagar el camp del tauler, el calendari ni el resum', async ({
  page,
}) => {
  await enter(page);
  for (const url of ['/', '/calendar', '/dashboard']) {
    await page.goto(url);
    const field = page.getByRole('combobox').first();
    await field.tap();
    await field.fill('Trucar #');
    const list = page.getByTestId('quickadd-suggestions');
    await expect(list).toBeVisible();
    // L'alçada canvia quan apareix el teclat. El camp i les opcions han de
    // continuar a la vista i l'opció escollida ha de tornar al mateix camp.
    for (const height of [680, 440]) {
      await page.setViewportSize({ width: 320, height });
      await expect
        .poll(async () => {
          const input = await field.boundingBox();
          const menu = await list.boundingBox();
          return (
            input !== null &&
            menu !== null &&
            menu.y >= 0 &&
            menu.y + menu.height <= height + 1 &&
            menu.x >= 0 &&
            menu.x + menu.width <= 321 &&
            (menu.y >= input.y + input.height || menu.y + menu.height <= input.y)
          );
        })
        .toBe(true);
    }
    await list.getByRole('option', { name: 'Personal', exact: true }).tap();
    await expect(field).toHaveValue('Trucar #Personal ');
    await expect(field).toBeFocused();
    await expect(list).toHaveCount(0);
    await field.clear();
    await page.setViewportSize({ width: 320, height: 680 });
  }
});
