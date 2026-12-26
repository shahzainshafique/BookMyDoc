const mongoose = require("mongoose");
const h = require("./helpers");
const labAi = require("../lib/labReportAi");
const jobs = require("../lib/reportJobs");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);

const SUMMARY = {
  isLabReport: true,
  title: "Complete blood count",
  patientSummary: "Most results are normal. Your haemoglobin is a little low.",
  clinicalSummary: "Mild normocytic anaemia (Hb 11.2 g/dL). WBC and platelets within range.",
  values: [
    { name: "Haemoglobin", value: "11.2", unit: "g/dL", referenceRange: "12.0-15.5", flag: "low" },
    { name: "Platelets", value: "250", unit: "10^9/L", referenceRange: "150-400", flag: "normal" },
  ],
};

const PDF = Buffer.from("%PDF-1.4\n% test report\n%%EOF\n");

beforeEach(() => {
  h.quietConsole();
  process.env.ANTHROPIC_API_KEY = "test-key";
  delete process.env.AI_DAILY_LIMIT;
  delete process.env.AI_ACCOUNT_DAILY_LIMIT;
  delete process.env.AI_IP_DAILY_LIMIT;
  jest.spyOn(labAi, "summarizeLabReport").mockResolvedValue({ status: "ready", summary: SUMMARY });
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
  jest.restoreAllMocks();
});

const upload = (token, { buffer = PDF, filename = "cbc.pdf", contentType = "application/pdf", patientId } = {}) => {
  const req = h.api().post("/api/reports").set("Authorization", token);
  if (patientId) req.field("patientId", String(patientId));
  return req.attach("file", buffer, { filename, contentType });
};
const get = (token, path) => h.api().get(`/api/reports${path}`).set("Authorization", token);

const patientWithDoctor = async () => {
  const { token: doctorToken, doctor } = await h.signUpAndLoginDoctor();
  const { token: patientToken, patient } = await h.signUpAndLoginPatient();
  await h.api().post("/api/patient/book-appointment").set("Authorization", patientToken)
    .send({ doctorId: doctor._id, appointmentDate: h.futureDate(3), appointmentTime: "10:00", appointmentLocation: "Clinic" })
    .expect(201);
  return { doctorToken, doctor, patientToken, patient };
};

describe("a patient's upload", () => {
  test("is summarised in the background, then shows the summary", async () => {
    const { token } = await h.signUpAndLoginPatient();
    const res = await upload(token).expect(201);
    expect(res.body.status).toBe("processing");
    expect(res.body.filename).toBe("cbc.pdf");

    await jobs.settled();
    expect(labAi.summarizeLabReport).toHaveBeenCalledWith({ buffer: PDF, contentType: "application/pdf" });
    const report = (await get(token, `/${res.body._id}`).expect(200)).body;
    expect(report.status).toBe("ready");
    expect(report.summary).toEqual(SUMMARY);

    const list = (await get(token, "").expect(200)).body;
    expect(list.map((r) => r._id)).toEqual([res.body._id]);
  });

  test("only PDFs, JPEGs and PNGs up to 5 MB are taken", async () => {
    const { token } = await h.signUpAndLoginPatient();
    expect((await upload(token, { filename: "a.txt", contentType: "text/plain" }).expect(400)).body.error)
      .toBe("Upload a PDF, JPEG or PNG file.");
    expect((await upload(token, { buffer: Buffer.alloc(5 * 1024 * 1024 + 1) }).expect(413)).body.error)
      .toBe("Files must be 5 MB or smaller.");
    expect((await h.api().post("/api/reports").set("Authorization", token).expect(400)).body.error)
      .toBe("Choose a file to upload.");
    expect(labAi.summarizeLabReport).not.toHaveBeenCalled();
  });

  test("isn't visible to another patient", async () => {
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    const { token: other } = await h.signUpAndLoginPatient({ email: "other@example.com" });
    await get(other, `/${body._id}`).expect(404);
    await get(other, `/${body._id}/file`).expect(404);
    expect((await get(other, "").expect(200)).body).toEqual([]);
  });

  test("can be downloaded by its owner", async () => {
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    const res = await get(token, `/${body._id}/file`).buffer(true).parse((r, cb) => {
      const chunks = [];
      r.on("data", (c) => chunks.push(c));
      r.on("end", () => cb(null, Buffer.concat(chunks)));
    }).expect(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect(res.body.equals(PDF)).toBe(true);
  });

  test("can be deleted by its owner, file and all", async () => {
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    await jobs.settled();
    await h.api().delete(`/api/reports/${body._id}`).set("Authorization", token).expect(204);
    await get(token, `/${body._id}`).expect(404);
    expect(await mongoose.connection.db.collection("files.files").countDocuments()).toBe(0);
  });
});

describe("a doctor", () => {
  test("sees and uploads reports for their own patients", async () => {
    const { doctorToken, patientToken, patient } = await patientWithDoctor();
    const mine = (await upload(patientToken).expect(201)).body;
    const theirs = (await upload(doctorToken, { patientId: patient._id, filename: "lipids.png", contentType: "image/png" }).expect(201)).body;
    expect(theirs.uploadedBy).toBe("doctor");
    await jobs.settled();

    const list = (await get(doctorToken, `?patientId=${patient._id}`).expect(200)).body;
    expect(list.map((r) => r._id).sort()).toEqual([mine._id, theirs._id].sort());
    expect(list[0].patient).toMatchObject({ firstname: "Ana", lastname: "Lee" });
    await get(doctorToken, `/${mine._id}`).expect(200);
    expect((await get(patientToken, "").expect(200)).body).toHaveLength(2);
  });

  test("can't reach patients they've never seen", async () => {
    const { token: doctorToken } = await h.signUpAndLoginDoctor();
    const { token: patientToken, patient } = await h.signUpAndLoginPatient();
    const { body } = await upload(patientToken).expect(201);
    await get(doctorToken, `/${body._id}`).expect(404);
    expect((await upload(doctorToken, { patientId: patient._id }).expect(403)).body.error)
      .toBe("You can only add reports for your own patients.");
    expect((await get(doctorToken, "").expect(200)).body).toEqual([]);
  });

  test("must say which patient a report is for", async () => {
    const { doctorToken } = await patientWithDoctor();
    expect((await upload(doctorToken).expect(400)).body.error).toBe("Choose the patient this report is for.");
  });
});

describe("when the AI can't run", () => {
  test("without an API key the report is kept and marked unavailable", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    await jobs.settled();
    const report = (await get(token, `/${body._id}`).expect(200)).body;
    expect(report.status).toBe("unavailable");
    expect(report.error).toBe("AI summaries aren't switched on for this server.");
    expect(labAi.summarizeLabReport).not.toHaveBeenCalled();
  });

  test("past the daily limit the report waits, and the AI isn't called", async () => {
    process.env.AI_ACCOUNT_DAILY_LIMIT = "1";
    const { token } = await h.signUpAndLoginPatient();
    await upload(token).expect(201);
    const second = (await upload(token).expect(201)).body;
    await jobs.settled();
    const report = (await get(token, `/${second._id}`).expect(200)).body;
    expect(report.status).toBe("limited");
    expect(report.error).toBe("You've reached today's limit for AI summaries. Try again tomorrow.");
    expect(labAi.summarizeLabReport).toHaveBeenCalledTimes(1);
  });

  test("the app-wide cap stops everyone", async () => {
    process.env.AI_DAILY_LIMIT = "1";
    const { token } = await h.signUpAndLoginPatient();
    await upload(token).expect(201);
    const { token: other } = await h.signUpAndLoginPatient({ email: "other@example.com" });
    const { body } = await upload(other).expect(201);
    await jobs.settled();
    expect((await get(other, `/${body._id}`).expect(200)).body.error)
      .toBe("The demo has reached today's limit for AI summaries. Try again tomorrow.");
  });

  test("a failed summary can be tried again", async () => {
    labAi.summarizeLabReport.mockResolvedValueOnce({ status: "failed", error: "Couldn't read this file." });
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    await jobs.settled();
    expect((await get(token, `/${body._id}`).expect(200)).body).toMatchObject({ status: "failed", error: "Couldn't read this file." });

    expect((await h.api().post(`/api/reports/${body._id}/retry`).set("Authorization", token).expect(200)).body.status).toBe("processing");
    await jobs.settled();
    expect((await get(token, `/${body._id}`).expect(200)).body.status).toBe("ready");
  });

  test("a ready report can't be re-run", async () => {
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    await jobs.settled();
    expect((await h.api().post(`/api/reports/${body._id}/retry`).set("Authorization", token).expect(409)).body.error)
      .toBe("This report already has a summary.");
  });

  test("an AI error that throws marks the report failed", async () => {
    labAi.summarizeLabReport.mockRejectedValueOnce(new Error("boom"));
    const { token } = await h.signUpAndLoginPatient();
    const { body } = await upload(token).expect(201);
    await jobs.settled();
    expect((await get(token, `/${body._id}`).expect(200)).body).toMatchObject({
      status: "failed",
      error: "Couldn't summarise this report. Try again in a moment.",
    });
  });
});

test("admins and strangers are kept out", async () => {
  await h.api().get("/api/reports").expect(401);
  await h.api().get("/api/reports").set("Authorization", h.tokenFor(new mongoose.Types.ObjectId(), "admin")).expect(403);
});

test("a report stuck processing (say, after a restart) can be retried after 5 minutes", async () => {
  const { token } = await h.signUpAndLoginPatient();
  const { body } = await upload(token).expect(201);
  await jobs.settled();
  const LabReport = mongoose.model("LabReport");
  await LabReport.collection.updateOne({ _id: new mongoose.Types.ObjectId(body._id) }, { $set: { status: "processing", updatedAt: new Date() } });
  await h.api().post(`/api/reports/${body._id}/retry`).set("Authorization", token).expect(409);
  await LabReport.collection.updateOne({ _id: new mongoose.Types.ObjectId(body._id) }, { $set: { updatedAt: new Date(Date.now() - 6 * 60 * 1000) } });
  await h.api().post(`/api/reports/${body._id}/retry`).set("Authorization", token).expect(200);
  await jobs.settled();
});
