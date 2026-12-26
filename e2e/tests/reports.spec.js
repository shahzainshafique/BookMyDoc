// @ts-check
const { test, expect } = require("@playwright/test");

const signIn = async (page, who) => {
  await page.goto(who === "doctor" ? "/logindoc" : "/patient/login");
  await page.getByTestId(`demo-${who}`).click();
  await page.waitForURL(who === "doctor" ? "**/docdash" : "**/patientdash");
  await page.getByRole("link", { name: "Lab reports" }).click();
  await page.getByRole("heading", { level: 1, name: "Lab reports" }).waitFor();
};

const PDF = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

test("a patient reads a summarised report and uploads a new one", async ({ page }) => {
  await signIn(page, "patient");

  const list = page.getByRole("list", { name: "Lab reports" });
  await expect(list.getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("heading", { level: 2, name: "Complete blood count" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What this means" })).toBeVisible();
  await expect(page.getByText("4 of 6 results out of range")).toBeVisible();
  const ferritin = page.getByRole("row", { name: /Ferritin/ });
  await expect(ferritin).toContainText("Low");
  await expect(page.getByText(/isn't medical advice/)).toBeVisible();

  await list.getByRole("button", { name: /Lipid panel/ }).click();
  await expect(page.getByText("Added by your doctor.", { exact: false })).toBeVisible();

  // The test server has no AI key, so a new upload is kept without a summary.
  await page.getByTestId("report-file").setInputFiles({ name: "march-bloods.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(page.getByRole("heading", { level: 2, name: "march-bloods" })).toBeVisible();
  await expect(page.getByText("AI summaries aren't switched on for this server.")).toBeVisible();
  await expect(list.getByRole("button")).toHaveCount(3);

  await page.getByRole("button", { name: "Delete report" }).click();
  await page.getByRole("button", { name: "Delete report" }).click();
  await expect(list.getByRole("button")).toHaveCount(2);
});

test("a file of the wrong type is turned away before upload", async ({ page }) => {
  await signIn(page, "patient");
  await page.getByTestId("report-file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
  await expect(page.getByRole("alert")).toHaveText("Upload a PDF, JPEG or PNG file.");
});

test("a doctor reads the clinical summary for a patient", async ({ page }) => {
  await signIn(page, "doctor");
  await page.getByLabel("Patient").selectOption({ label: "Alex Morgan" });
  const list = page.getByRole("list", { name: "Lab reports" });
  await expect(list.getByRole("button")).toHaveCount(2);
  await list.getByRole("button", { name: /Complete blood count/ }).click();
  await expect(page.getByRole("heading", { name: "Clinical summary" })).toBeVisible();
  await expect(page.getByText(/Mild microcytic anaemia/)).toBeVisible();
  await expect(page.getByText("Added by the patient.", { exact: false })).toBeVisible();
});
