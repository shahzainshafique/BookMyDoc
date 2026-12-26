// @ts-check
const { test, expect } = require("@playwright/test");

const openChecker = async (page) => {
  await page.goto("/patient/login");
  await page.getByTestId("demo-patient").click();
  await page.waitForURL("**/patientdash");
  await page.getByRole("link", { name: "Check symptoms" }).first().click();
  await page.getByRole("heading", { level: 1, name: "Check symptoms" }).waitFor();
};

test("an example gets a specialty and a link that books it", async ({ page }) => {
  await openChecker(page);
  await page.getByRole("button", { name: /itchy, red rash/ }).click();
  await page.getByRole("button", { name: "Check my symptoms" }).click();

  await expect(page.getByRole("heading", { level: 2, name: "Book a visit in the next few days" })).toBeVisible();
  await expect(page.getByText("Get help sooner if you notice")).toBeVisible();
  await page.getByRole("link", { name: "Book a Dermatology doctor" }).click();
  await page.waitForURL("**/patientdash?specialty=Dermatology");
  await expect(page.getByRole("button", { name: "Dermatology", pressed: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Book Appointment" })).toHaveCount(1);
});

test("emergency signs get an emergency answer and no booking link", async ({ page }) => {
  await openChecker(page);
  await page.getByLabel("What are your symptoms?").fill("My husband's face is drooping and his speech is slurred");
  await page.getByRole("button", { name: "Check my symptoms" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Get emergency help now" })).toBeVisible();
  await expect(page.getByText(/Call your local emergency number now/)).toBeVisible();
  await expect(page.getByRole("link", { name: /^Book a/ })).toHaveCount(0);
});

test("without an AI key, free text is explained and the form checks its fields", async ({ page }) => {
  await openChecker(page);
  await page.getByRole("button", { name: "Check my symptoms" }).click();
  await expect(page.getByText("Describe your symptoms in a sentence or two")).toBeVisible();

  await page.getByLabel("What are your symptoms?").fill("A dry cough for about a week, worse at night");
  await page.getByRole("button", { name: "Check my symptoms" }).click();
  await expect(page.getByRole("alert")).toContainText("isn't switched on for this server");
});
