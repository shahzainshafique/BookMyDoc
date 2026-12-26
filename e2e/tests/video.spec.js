// @ts-check
const fs = require("fs");
const path = require("path");
const { test, expect, chromium } = require("@playwright/test");

// These need the LiveKit server that get-livekit.sh downloads.
const hasLiveKit = fs.existsSync(path.join(__dirname, "..", ".bin", "livekit-server"));
test.skip(!hasLiveKit, "LiveKit isn't downloaded; run e2e/get-livekit.sh");

const mediaArgs = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];

// A browser of its own for each side, with a fake camera and microphone.
const openAs = async (who, baseURL) => {
  const browser = await chromium.launch({ args: mediaArgs });
  const context = await browser.newContext({ baseURL, permissions: ["camera", "microphone"] });
  const page = await context.newPage();
  if (who === "doctor") {
    await page.goto("/logindoc");
    await page.getByTestId("demo-doctor").click();
    await page.waitForURL("**/docdash");
  } else {
    await page.goto("/patient/login");
    await page.getByTestId("demo-patient").click();
    await page.waitForURL("**/patientdash");
  }
  return { browser, page };
};

test("the demo doctor and patient meet in today's video visit", async ({ baseURL }) => {
  const doctor = await openAs("doctor", baseURL);
  const patient = await openAs("patient", baseURL);
  try {
    // The doctor joins Alex Morgan's visit from today's list and waits.
    await doctor.page
      .getByTestId("today-list")
      .getByRole("listitem")
      .filter({ hasText: "Alex Morgan" })
      .getByRole("link", { name: "Join video visit" })
      .click();
    await doctor.page.getByRole("heading", { name: "Ready to join?" }).waitFor();
    await expect(doctor.page.getByTestId("preview")).toBeVisible();
    await doctor.page.getByRole("button", { name: "Join visit" }).click();
    await expect(doctor.page.getByTestId("waiting")).toContainText("Waiting for Alex Morgan to join");
    await expect(doctor.page.getByTestId("self-tile")).toBeVisible();

    // The patient joins from My appointments.
    await patient.page.getByRole("link", { name: "My appointments" }).first().click();
    await patient.page.getByRole("link", { name: "Join video visit" }).click();
    await patient.page.getByRole("button", { name: "Join visit" }).click();

    // Each sees the other.
    await expect(patient.page.getByTestId("remote-tile")).toBeVisible({ timeout: 20_000 });
    await expect(doctor.page.getByTestId("remote-tile")).toBeVisible({ timeout: 20_000 });
    await expect(doctor.page.getByTestId("waiting")).toHaveCount(0);
    await expect(doctor.page.getByTestId("remote-tile")).toContainText("Alex Morgan");
    await expect(patient.page.getByTestId("remote-tile")).toContainText(/Dr\. \w+/);

    // Leaving offers a way back in.
    await patient.page.getByRole("button", { name: "Leave" }).click();
    await expect(patient.page.getByText("You left the visit")).toBeVisible();
    await expect(doctor.page.getByTestId("waiting")).toBeVisible({ timeout: 20_000 });
  } finally {
    await doctor.browser.close();
    await patient.browser.close();
  }
});

test("a visit on another day can't be joined", async ({ page }) => {
  await page.goto("/patient/login");
  await page.getByTestId("demo-patient").click();
  await page.waitForURL("**/patientdash");
  await page.getByRole("link", { name: "My appointments" }).first().click();
  const later = page.getByTestId("upcoming").getByTestId("appointment").nth(1);
  await expect(later).toBeVisible();
  await expect(later.getByRole("link", { name: "Join video visit" })).toHaveCount(0);
});
