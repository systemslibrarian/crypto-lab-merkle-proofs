import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('proof explanations distinguish hash inputs and snapshot membership', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 800 });
  await page.goto('./');

  await expect(page.locator('section[aria-labelledby="s-what"]')).toContainText(
    'Changing a byte is expected to change the root',
  );
  await expect(page.locator('section[aria-labelledby="s-proof"]')).toContainText(
    'checks membership along the supplied left/right path',
  );
  await expect(page.locator('section[aria-labelledby="s-sec"] .quiz-card')).toHaveAttribute(
    'data-why-correct', /different input bytes/,
  );

  await page.locator('#ct-run').click();
  await expect(page.locator('#ct-status')).toContainText(/INCLUDED.*snapshot.*32 sibling hashes/);
  await page.locator('#ct-output summary').first().click();
  await expect(page.locator('#ct-output .mt-step')).toHaveCount(32);
  await expect(page.locator('#ct-output summary').first()).toContainText('sides derived from index and size');

  const results = await new AxeBuilder({ page })
    .include('#ct-output')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});
