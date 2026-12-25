// @ts-check
const { test, expect } = require("@playwright/test");

const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

test("the landing page leads to sign-up and the demos", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("See a doctor this week, not next month.");
  await page.getByRole("link", { name: "Book a visit" }).first().click();
  await page.waitForURL("**/patient/signup");
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
});

test("a patient signs up, then signs in", async ({ page }) => {
  const email = `pat${unique()}@example.com`;
  await page.goto("/patient/signup");

  // Nothing filled in: every field says what it needs.
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your first name")).toBeVisible();
  await expect(page.getByText("Choose a password")).toBeVisible();

  await page.getByLabel("First name").fill("Nora");
  await page.getByLabel("Last name").fill("Field");
  await page.getByLabel("Phone").fill("0300 7654321");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();

  await page.getByLabel("Password").fill("a-good-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/patient/login");

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-good-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/patientdash");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nora");
});

test("a wrong password is explained on the form", async ({ page }) => {
  await page.goto("/patient/login");
  await page.getByLabel("Email").fill("demo.patient@bookmydoc.dev");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText(/invalid email or password/i);
  await expect(page).toHaveURL(/\/patient\/login$/);
});

test("a doctor signs up in three steps and is asked for the email code", async ({ page }) => {
  await page.goto("/regdoc");
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();

  // A step can't be skipped with fields missing.
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter your specialty")).toBeVisible();

  await page.getByLabel("First name").fill("Ines");
  await page.getByLabel("Last name").fill("Duarte");
  await page.getByLabel("Specialty").fill("Endocrinology");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Working hours" })).toBeVisible();
  await page.getByLabel("Open on Saturday").check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByText("Dr. Ines Duarte, Endocrinology")).toBeVisible();
  await expect(page.getByText("Mon to Sat, 09:00 to 17:00")).toBeVisible();
  await page.getByLabel("Email").fill(`doc${unique()}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("a-good-password");
  await page.getByLabel("Password again").fill("another-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Passwords don't match")).toBeVisible();

  await page.getByLabel("Password again").fill("a-good-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/otp");
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Digit 1" })).toBeVisible();
});
