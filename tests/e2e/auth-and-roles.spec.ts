import { expect, test } from "@playwright/test";

const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || "DemoPass123!";

async function loginAs(
  page: import("@playwright/test").Page,
  email: string,
  expectedPath: string
) {
  await page.goto("/login");
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await expect(page).toHaveURL(new RegExp(expectedPath));
}

test("unauthenticated users are redirected from dashboard to login", async ({
  page,
}) => {
  await page.goto("/dashboard/admin");
  await expect(page).toHaveURL(/\/login/);
});

test("public homepage renders without errors and links to login/register", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/JIT/i);
  await expect(page.getByRole("link", { name: /sign in|log in/i }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /register/i }).first()).toBeVisible();
});

test.describe("seeded role journeys (require running server + seeded DB)", () => {
  test.skip(
    !process.env.E2E_RUN_AUTHENTICATED,
    "Set E2E_RUN_AUTHENTICATED=1 when running against a seeded test server."
  );

  test("STUDENT can log in, browse courses, and check grades", async ({ page }) => {
    await loginAs(page, process.env.E2E_STUDENT_EMAIL || "student1@jit.edu.et", "/dashboard/student");
    await page.goto("/dashboard/student/courses");
    await expect(page.getByText(/available courses/i)).toBeVisible();
    await page.goto("/dashboard/student/grades");
    await expect(page.getByText(/grades|gpa/i).first()).toBeVisible();
  });

  test("INSTRUCTOR can log in and open assigned offerings", async ({ page }) => {
    await loginAs(page, process.env.E2E_INSTRUCTOR_EMAIL || "instructor1@jit.edu.et", "/dashboard/instructor");
    await page.goto("/dashboard/instructor/offerings");
    await expect(page.getByText(/offerings/i).first()).toBeVisible();
  });

  test("REGISTRAR can log in and open reports", async ({ page }) => {
    await loginAs(page, process.env.E2E_REGISTRAR_EMAIL || "registrar@jit.edu.et", "/dashboard/registrar");
    await page.goto("/dashboard/registrar/reports");
    await expect(page.getByText(/reports/i).first()).toBeVisible();
  });

  test("ADMIN can log in and open activity logs", async ({ page }) => {
    await loginAs(page, process.env.E2E_ADMIN_EMAIL || "admin@jit.edu.et", "/dashboard/admin");
    await page.goto("/dashboard/admin/logs");
    await expect(page.getByText(/activity log/i).first()).toBeVisible();
  });
});
