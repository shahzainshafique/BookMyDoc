// @ts-check
const { test, expect } = require("@playwright/test");

test("a patient sees visits and reports on one timeline and opens a report", async ({ page }) => {
  await page.goto("/patient/login");
  await page.getByTestId("demo-patient").click();
  await page.waitForURL("**/patientdash");
  await page.getByRole("link", { name: "My health" }).click();
  await page.getByRole("heading", { level: 1, name: "My health" }).waitFor();

  await expect(page.getByTestId("count-reports")).toHaveText("2");
  await expect(page.getByTestId("count-flagged")).toHaveText("6");
  await expect(page.getByRole("list", { name: "Coming up" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("Complete blood count")).toBeVisible();

  await page.getByRole("button", { name: "Lab reports" }).click();
  await expect(page.getByRole("heading", { name: "Coming up" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Read report" })).toHaveCount(2);

  await page.getByRole("listitem").filter({ hasText: "Lipid panel" }).getByRole("link", { name: "Read report" }).click();
  await page.waitForURL("**/patient/reports?report=*");
  await expect(page.getByRole("heading", { level: 2, name: "Lipid panel (fasting)" })).toBeVisible();
});

test("a doctor reads a patient's record and jumps to a report", async ({ page }) => {
  await page.goto("/logindoc");
  await page.getByTestId("demo-doctor").click();
  await page.waitForURL("**/docdash");
  await page.getByRole("link", { name: "Patient records" }).click();
  await page.getByLabel("Patient").selectOption({ label: "Alex Morgan" });

  // One past visit and today's video visit.
  await expect(page.getByText("Visit with you")).toHaveCount(2);
  await expect(page.getByTestId("count-visits")).toHaveText("1");
  await page.getByRole("listitem").filter({ hasText: "Complete blood count" }).getByRole("link", { name: "Read report" }).click();
  await page.waitForURL("**/doctor/reports?patient=*");
  await expect(page.getByRole("heading", { name: "Clinical summary" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Complete blood count" })).toBeVisible();
});
