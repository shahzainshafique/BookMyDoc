// @ts-check
const fs = require("fs");
const path = require("path");
const { test, expect, chromium } = require("@playwright/test");

const hasLiveKit = fs.existsSync(path.join(__dirname, "..", ".bin", "livekit-server"));

// Headless Chromium has no speech recognition, so each page gets a stand-in
// that turns window.__say(text) into a finished line of speech.
const fakeSpeech = () => {
  class FakeRecognition {
    constructor() {
      window.__recognizer = this;
    }
    start() {
      window.__listening = true;
      setTimeout(() => this.onstart && this.onstart(), 0);
    }
    stop() {
      window.__listening = false;
    }
    abort() {
      window.__listening = false;
    }
  }
  window.SpeechRecognition = FakeRecognition;
  window.__say = (text) => {
    const r = window.__recognizer;
    if (!window.__listening || !r || !r.onresult) return false;
    const alt = { transcript: text };
    const result = Object.assign([alt], { isFinal: true });
    r.onresult({ resultIndex: 0, results: [result] });
    return true;
  };
};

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

const openAs = async (who, baseURL) => {
  const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
  const context = await browser.newContext({ baseURL, permissions: ["camera", "microphone"] });
  await context.addInitScript(fakeSpeech);
  const page = await context.newPage();
  await signIn(page, who);
  return { browser, page };
};

const say = async (page, text) => expect.poll(() => page.evaluate((t) => window.__say(t), text)).toBe(true);

test("the patient reads the notes from their last visit", async ({ page }) => {
  await signIn(page, "patient");
  await page.getByRole("link", { name: "My health" }).first().click();
  await page.getByRole("link", { name: "Visit notes" }).first().click();
  await page.waitForURL("**/patient/visit/*/notes");
  const notes = page.getByTestId("shared-notes");
  await expect(notes).toContainText("What we talked about");
  await expect(notes).toContainText("iron tablet");
  await expect(notes.getByRole("heading", { name: "Follow-up" })).toBeVisible();
});

test("the doctor sees the transcript beside the shared notes", async ({ page }) => {
  await signIn(page, "doctor");
  await page.getByRole("link", { name: "Patient records" }).click();
  await page.getByLabel("Patient").selectOption({ label: "Alex Morgan" });
  await page.getByRole("link", { name: "Visit notes" }).click();
  await expect(page.getByTestId("transcript").getByRole("listitem")).toHaveCount(14);
  await expect(page.getByTestId("notes-status")).toHaveText("Shared with the patient, drafted by AI");
  await expect(page.getByLabel("Assessment")).toHaveValue(/iron deficiency anaemia/);
});

test.describe("during a video visit", () => {
  test.skip(!hasLiveKit, "LiveKit isn't downloaded; run e2e/get-livekit.sh");

  const joinBoth = async (baseURL) => {
    const doctor = await openAs("doctor", baseURL);
    const patient = await openAs("patient", baseURL);
    await doctor.page
      .getByTestId("today-list")
      .getByRole("listitem")
      .filter({ hasText: "Alex Morgan" })
      .getByRole("link", { name: "Join video visit" })
      .click();
    await doctor.page.getByRole("button", { name: "Join visit" }).click();
    await patient.page.getByRole("link", { name: "My appointments" }).first().click();
    await patient.page.getByRole("link", { name: "Join video visit" }).click();
    await patient.page.getByRole("button", { name: "Join visit" }).click();
    await expect(doctor.page.getByTestId("remote-tile")).toBeVisible({ timeout: 20_000 });
    return { doctor, patient };
  };

  test("a patient can say no to notes", async ({ baseURL }) => {
    const { doctor, patient } = await joinBoth(baseURL);
    try {
      await doctor.page.getByRole("button", { name: "Take notes" }).click();
      await expect(doctor.page.getByTestId("notes-waiting")).toContainText("Waiting for Alex Morgan to agree");
      await patient.page.getByTestId("notes-ask").getByRole("button", { name: "No thanks" }).click();
      await expect(doctor.page.getByText("Alex Morgan said no to notes.")).toBeVisible();
      await expect(patient.page.getByTestId("notes-ask")).toHaveCount(0);
      expect(await patient.page.evaluate(() => Boolean(window.__listening))).toBe(false);
    } finally {
      await doctor.browser.close();
      await patient.browser.close();
    }
  });

  test("with the patient's agreement, both sides are transcribed and the doctor shares notes", async ({ baseURL }) => {
    const { doctor, patient } = await joinBoth(baseURL);
    try {
      await doctor.page.getByRole("button", { name: "Take notes" }).click();
      const ask = patient.page.getByTestId("notes-ask");
      await expect(ask).toContainText("would like to take notes");
      await ask.getByRole("button", { name: "Allow notes" }).click();
      await expect(doctor.page.getByTestId("notes-on")).toBeVisible();
      await expect(patient.page.getByTestId("notes-on")).toBeVisible();

      await say(doctor.page, "What brings you in today?");
      await expect(doctor.page.getByTestId("notes-on")).toContainText("1 of your lines written down");
      await say(patient.page, "I have had a dry cough for two weeks.");
      await expect(patient.page.getByTestId("notes-on")).toContainText("1 of your lines written down");

      // A muted microphone isn't transcribed.
      await patient.page.getByRole("button", { name: "Microphone" }).first().click();
      await expect(patient.page.getByTestId("notes-on")).toContainText("Your microphone is off");
      expect(await patient.page.evaluate(() => window.__say("This should not be kept"))).toBe(false);

      await doctor.page.getByRole("button", { name: "Leave" }).click();
      await doctor.page.getByRole("link", { name: "Write up notes" }).click();
      await doctor.page.waitForURL("**/doctor/visit/*/notes");
      const transcript = doctor.page.getByTestId("transcript").getByRole("listitem");
      await expect(transcript).toHaveCount(2);
      await expect(transcript.nth(0)).toContainText("YouWhat brings you in today?");
      await expect(transcript.nth(1)).toContainText("AlexI have had a dry cough for two weeks.");

      // No AI key in the test stack: the doctor is told, and writes the notes by hand.
      await doctor.page.getByRole("button", { name: "Draft with AI" }).click();
      await expect(doctor.page.getByRole("alert")).toContainText("AI notes aren't switched on");
      await doctor.page.getByLabel("Reason for visit").fill("Dry cough for two weeks");
      await doctor.page.getByLabel("Plan", { exact: true }).fill("Honey and warm drinks. Chest X-ray if it lasts another two weeks.");
      await doctor.page.getByRole("button", { name: "Save and share with patient" }).click();
      await expect(doctor.page.getByRole("alert")).toContainText("Write a summary for the patient before sharing.");
      await doctor.page.getByLabel("Summary for the patient").fill("Your cough sounds like it follows a cold. Rest, and book again if it lasts.");
      await doctor.page.getByRole("button", { name: "Save and share with patient" }).click();
      await expect(doctor.page.getByTestId("notes-status")).toHaveText("Shared with the patient");

      await patient.page.getByRole("button", { name: "Leave" }).click();
      await patient.page.getByRole("link", { name: "Back to appointments" }).click();
      await patient.page.getByRole("link", { name: "My health" }).first().click();
      await patient.page.getByRole("link", { name: "Visit notes" }).first().click();
      const shared = patient.page.getByTestId("shared-notes");
      await expect(shared).toContainText("Your cough sounds like it follows a cold.");
      await expect(shared).toContainText("Chest X-ray");
      await expect(shared).not.toContainText("Dry cough for two weeks");
    } finally {
      await doctor.browser.close();
      await patient.browser.close();
    }
  });
});
