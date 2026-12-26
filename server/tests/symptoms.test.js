const mongoose = require("mongoose");
const h = require("./helpers");
const symptomCheck = require("../lib/symptomCheck");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);

const RESULT = {
  urgency: "soon",
  specialty: "Neurology",
  summary: "Headaches that keep coming back are worth a check.",
  reasons: ["They have lasted weeks"],
  watchFor: ["Sudden severe headache"],
  askDoctor: ["Could these be migraines?"],
};

beforeEach(() => {
  h.quietConsole();
  process.env.ANTHROPIC_API_KEY = "test-key";
  delete process.env.AI_ACCOUNT_DAILY_LIMIT;
  jest.spyOn(symptomCheck, "checkSymptoms").mockResolvedValue({ status: "ready", result: RESULT });
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  jest.restoreAllMocks();
});

const check = (token, body) => h.api().post("/api/symptoms/check").set("Authorization", token).send(body);

// A verified doctor in a given specialty.
const doctorIn = async (specialization, email) => {
  await h.signUpAndLoginDoctor({ specialization, email });
};

test("suggests a specialty from the doctors on the app and counts them", async () => {
  await doctorIn("Neurology", "n1@example.com");
  await doctorIn("Neurology", "n2@example.com");
  await doctorIn("Cardiology", "c1@example.com");
  const { token } = await h.signUpAndLoginPatient();

  const { body } = await check(token, { description: "Headaches most days for three weeks", age: 29, duration: "week-plus" }).expect(200);
  expect(body).toEqual({ source: "ai", result: RESULT, doctorCount: 2 });
  const arg = symptomCheck.checkSymptoms.mock.calls[0][0];
  expect(arg).toMatchObject({ description: "Headaches most days for three weeks", age: 29, duration: "week-plus" });
  expect(arg.specialties.sort()).toEqual(["Cardiology", "General Practice", "Neurology"]);
});

test("emergency signs get an answer at once, with no AI call and no limit used", async () => {
  process.env.AI_ACCOUNT_DAILY_LIMIT = "0";
  const { token } = await h.signUpAndLoginPatient();
  const { body } = await check(token, { description: "Sudden crushing chest pain and sweating" }).expect(200);
  expect(body.source).toBe("safety");
  expect(body.result.urgency).toBe("emergency");
  expect(body.result.summary).toMatch(/emergency/i);
  expect(symptomCheck.checkSymptoms).not.toHaveBeenCalled();
});

test("demo examples are answered from stored results", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { token } = await h.signUpAndLoginPatient();
  const examples = (await h.api().get("/api/symptoms/examples").set("Authorization", token).expect(200)).body;
  expect(examples.length).toBeGreaterThanOrEqual(3);
  const { body } = await check(token, { description: examples[0] }).expect(200);
  expect(body.source).toBe("example");
  expect(body.result.urgency).toBeDefined();
  expect(symptomCheck.checkSymptoms).not.toHaveBeenCalled();
});

test("checks what's sent", async () => {
  const { token } = await h.signUpAndLoginPatient();
  expect((await check(token, { description: "ow" }).expect(400)).body.error).toBe("Describe your symptoms in a sentence or two.");
  expect((await check(token, { description: "x".repeat(1501) }).expect(400)).body.error).toBe("Keep it under 1500 characters.");
  expect((await check(token, { description: "A cough for days", age: 200 }).expect(400)).body.error).toBe("Enter an age from 0 to 120.");
  expect((await check(token, { description: "A cough for days", duration: "forever" }).expect(400)).body.error).toBe("Choose how long it has been going on.");
  expect(symptomCheck.checkSymptoms).not.toHaveBeenCalled();
});

test("without an API key it says the checker is off", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { token } = await h.signUpAndLoginPatient();
  expect((await check(token, { description: "A cough for three days" }).expect(503)).body.error)
    .toBe("The symptom checker isn't switched on for this server. Try one of the examples.");
});

test("past the daily limit it says to try tomorrow", async () => {
  process.env.AI_ACCOUNT_DAILY_LIMIT = "1";
  const { token } = await h.signUpAndLoginPatient();
  await check(token, { description: "A cough for three days" }).expect(200);
  expect((await check(token, { description: "A cough for four days" }).expect(429)).body.error)
    .toBe("You've reached today's limit for AI summaries. Try again tomorrow.");
});

test("an AI failure is explained", async () => {
  symptomCheck.checkSymptoms.mockResolvedValueOnce({ status: "failed", error: "The AI declined to answer this." });
  symptomCheck.checkSymptoms.mockRejectedValueOnce(new Error("overloaded"));
  const { token } = await h.signUpAndLoginPatient();
  expect((await check(token, { description: "A cough for three days" }).expect(502)).body.error).toBe("The AI declined to answer this.");
  expect((await check(token, { description: "A cough for three days" }).expect(502)).body.error)
    .toBe("Couldn't check your symptoms just now. Try again in a moment.");
});

test("only patients can use it", async () => {
  await h.api().post("/api/symptoms/check").send({ description: "A cough" }).expect(401);
  const { token } = await h.signUpAndLoginDoctor();
  await check(token, { description: "A cough for three days" }).expect(403);
  await check(h.tokenFor(new mongoose.Types.ObjectId(), "admin"), { description: "A cough for three days" }).expect(403);
});
