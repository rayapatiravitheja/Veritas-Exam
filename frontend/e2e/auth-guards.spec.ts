import { expect, test } from '@playwright/test';

/**
 * Starter E2E suite verifying unauthenticated route guards and auth tab toggling.
 *
 * Local setup (requires Node 22+ and Chromium):
 *   npm --prefix frontend install -D @playwright/test
 *   npx --prefix frontend playwright install chromium
 *   npm run test:e2e
 */
const PROTECTED_ROUTES = [
  '/',
  '/student',
  '/student/exams/test-123/verify',
  '/student/exams/test-123/attempt',
  '/teacher',
  '/teacher/exams/test-123',
  '/admin',
];

for (const route of PROTECTED_ROUTES) {
  test(`unauthenticated visit to ${route} redirects to /login`, async ({ page }) => {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Veritas Exam' })).toBeVisible();
  });
}

test('login page toggles between Sign in and Create account tabs', async ({ page }) => {
  await page.goto('/login');

  const signInTab = page.getByRole('tab', { name: 'Sign in' });
  const createAccountTab = page.getByRole('tab', { name: 'Create account' });

  await expect(signInTab).toHaveAttribute('aria-selected', 'true');
  await expect(createAccountTab).toHaveAttribute('aria-selected', 'false');

  await createAccountTab.click();
  await expect(createAccountTab).toHaveAttribute('aria-selected', 'true');
  await expect(signInTab).toHaveAttribute('aria-selected', 'false');

  await signInTab.click();
  await expect(signInTab).toHaveAttribute('aria-selected', 'true');
});
