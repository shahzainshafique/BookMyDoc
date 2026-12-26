// @ts-check
const { test, expect } = require("@playwright/test");

const signIn = async (page, who) => {
  if (who === "doctor") {
    await page.goto("/logindoc");
    await page.getByTestId("demo-doctor").click();
    await page.waitForURL("**/docdash");
  } else {
    await page.goto("/patient/login");
    await page.getByTestId("demo-patient").click();
    await page.waitForURL("**/patientdash");
  }
};

const messagesLink = (page) => page.getByRole("link", { name: /^Messages/ }).first();

test("unread messages show in the nav and clear once read", async ({ page }) => {
  await signIn(page, "doctor");
  await expect(messagesLink(page).getByTestId("unread-badge")).toContainText("2");
  await messagesLink(page).click();
  const hannah = page.getByTestId("conversation").filter({ hasText: "Hannah Schmidt" });
  await expect(hannah).toContainText("I took it twice and got about the same.");
  await hannah.click();
  await expect(page.getByTestId("message-theirs").filter({ hasText: "148/92" })).toBeVisible();
  await expect(messagesLink(page).getByTestId("unread-badge")).toHaveCount(0);
  await expect(hannah).not.toContainText("unread");
});

test("the patient sees their doctor's reply waiting", async ({ page }) => {
  await signIn(page, "patient");
  await expect(messagesLink(page).getByTestId("unread-badge")).toContainText("1");
  await messagesLink(page).click();
  await page.getByTestId("conversation").filter({ hasText: "Dr. Sarah Mitchell" }).click();
  await expect(page.getByText("the gynaecology referral has been sent", { exact: false })).toBeVisible();
  await expect(page.getByText("Today", { exact: true })).toBeVisible();
  await expect(page.getByTestId("read-mark")).toHaveCount(1);
  await expect(messagesLink(page).getByTestId("unread-badge")).toHaveCount(0);
});

test("an upcoming appointment links to a conversation with that doctor", async ({ page }) => {
  await signIn(page, "patient");
  await page.getByRole("link", { name: "My appointments" }).first().click();
  const card = page.getByTestId("upcoming").getByTestId("appointment").first();
  const doctor = (await card.getByRole("heading", { level: 3 }).textContent()) || "";
  await card.getByRole("link", { name: "Message" }).click();
  await page.waitForURL("**/patient/messages?with=*");
  await expect(page.getByRole("heading", { level: 2, name: doctor.trim() })).toBeVisible();
  await expect(page.getByText("No messages yet")).toBeVisible();
});

test("a conversation happens live, with typing and read receipts", async ({ browser }) => {
  const doctorContext = await browser.newContext();
  const patientContext = await browser.newContext();
  const doctor = await doctorContext.newPage();
  const patient = await patientContext.newPage();
  try {
    await signIn(doctor, "doctor");
    await doctor.getByRole("link", { name: "Patient records" }).click();
    await doctor.getByLabel("Patient").selectOption({ label: "Alex Morgan" });
    await doctor.getByRole("link", { name: "Message", exact: true }).click();
    await doctor.waitForURL("**/doctor/messages?with=*");
    await expect(doctor.getByRole("heading", { level: 2, name: "Alex Morgan" })).toBeVisible();

    await signIn(patient, "patient");
    await messagesLink(patient).click();
    await patient.getByTestId("conversation").filter({ hasText: "Dr. Sarah Mitchell" }).click();
    const box = patient.getByLabel("Message Dr. Sarah Mitchell");
    await box.fill("Hi doctor, the iron tablets are going fine now.");
    await expect(doctor.getByText("Alex is typing…")).toBeVisible();
    await box.press("Enter");
    await expect(box).toHaveValue("");

    // It arrives on the doctor's screen without a reload, and the doctor
    // having it open marks it read on the patient's.
    await expect(doctor.getByTestId("message-theirs").last()).toContainText("Hi doctor, the iron tablets are going fine now.");
    await expect(patient.getByTestId("message-mine").last()).toContainText("the iron tablets are going fine");
    await expect(patient.getByTestId("read-mark")).toBeVisible();
    await expect(patient.getByTestId("message-mine").last().getByTestId("read-mark")).toBeVisible();

    await doctor.getByLabel("Message Alex Morgan").fill("Great to hear.\nKeep taking them with orange juice.");
    await doctor.getByRole("button", { name: "Send" }).click();
    await expect(patient.getByTestId("message-theirs").last()).toContainText("Great to hear. Keep taking them with orange juice.");
    await expect(patient.getByText("Dr. Sarah Mitchell", { exact: true }).first()).toBeVisible();

    // Empty messages can't be sent.
    await expect(patient.getByRole("button", { name: "Send" })).toBeDisabled();
  } finally {
    await doctorContext.close();
    await patientContext.close();
  }
});
