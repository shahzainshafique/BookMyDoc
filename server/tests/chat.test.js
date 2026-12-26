const mongoose = require("mongoose");
const h = require("./helpers");
const realtime = require("../lib/realtime");
const chat = require("../controller/chat.controller");

beforeAll(h.startDb);
afterEach(h.clearDb);
afterAll(h.stopDb);
beforeEach(() => {
  h.quietConsole();
  chat.resetRateLimit();
  jest.spyOn(realtime, "emitTo");
});
afterEach(() => jest.restoreAllMocks());

const send = (token, otherId, text) =>
  h.api().post(`/api/chat/${otherId}/messages`).set("Authorization", token).send({ text });
const list = (token) => h.api().get("/api/chat/conversations").set("Authorization", token);
const thread = (token, otherId, q = "") => h.api().get(`/api/chat/${otherId}/messages${q}`).set("Authorization", token);
const unread = (token) => h.api().get("/api/chat/unread").set("Authorization", token);

test("a patient and their doctor can message each other", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const sent = (await send(v.patientToken, v.doctor._id, "  Hello doctor, quick question about my tablets.  ").expect(201)).body;
  expect(sent).toMatchObject({ from: "patient", text: "Hello doctor, quick question about my tablets.", readAt: null });
  await send(v.doctorToken, v.patient._id, "Of course, go ahead.").expect(201);

  const doctorThread = (await thread(v.doctorToken, v.patient._id).expect(200)).body;
  expect(doctorThread.messages.map((m) => [m.from, m.text])).toEqual([
    ["patient", "Hello doctor, quick question about my tablets."],
    ["doctor", "Of course, go ahead."],
  ]);
  expect(doctorThread.hasMore).toBe(false);
  expect(doctorThread.other).toMatchObject({ _id: String(v.patient._id) });
});

test("each message reaches both people live", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const sent = (await send(v.patientToken, v.doctor._id, "Hi").expect(201)).body;
  expect(realtime.emitTo).toHaveBeenCalledWith("doctor", String(v.doctor._id), "chat:message", expect.objectContaining({ _id: sent._id }));
  expect(realtime.emitTo).toHaveBeenCalledWith("patient", String(v.patient._id), "chat:message", expect.objectContaining({ _id: sent._id }));
});

test("the list shows everyone you've had a visit with, newest conversation first, with unread counts", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const { token: d2Token, doctor: d2 } = await h.signUpAndLoginDoctor({ email: "second.doc@example.com", firstname: "Omar" });
  await h.api().post("/api/patient/book-appointment").set("Authorization", v.patientToken)
    .send({ doctorId: d2._id, appointmentDate: h.futureDate(3), appointmentTime: "11:00", appointmentLocation: "Clinic" })
    .expect(201);

  let convos = (await list(v.patientToken).expect(200)).body;
  expect(convos).toHaveLength(2);
  expect(convos.every((c) => c.last === null && c.unread === 0)).toBe(true);

  await send(d2Token, v.patient._id, "Please bring your last test results.").expect(201);
  await send(v.doctorToken, v.patient._id, "How are you feeling?").expect(201);
  await send(v.doctorToken, v.patient._id, "Any side effects?").expect(201);

  convos = (await list(v.patientToken)).body;
  expect(convos.map((c) => [String(c.other._id), c.unread, c.last.text])).toEqual([
    [String(v.doctor._id), 2, "Any side effects?"],
    [String(d2._id), 1, "Please bring your last test results."],
  ]);
  expect(convos[0].other.specialization).toBeDefined();
  expect((await unread(v.patientToken)).body).toEqual({ count: 3 });
  expect((await unread(v.doctorToken)).body).toEqual({ count: 0 });
});

test("reading a conversation clears its unread count and tells the sender", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  await send(v.doctorToken, v.patient._id, "Your results are in.");
  await send(v.doctorToken, v.patient._id, "All normal.");
  realtime.emitTo.mockClear();

  const read = (await h.api().post(`/api/chat/${v.doctor._id}/read`).set("Authorization", v.patientToken).expect(200)).body;
  expect(read.updated).toBe(2);
  expect((await unread(v.patientToken)).body.count).toBe(0);
  expect((await thread(v.doctorToken, v.patient._id)).body.messages.every((m) => m.readAt)).toBe(true);
  expect(realtime.emitTo).toHaveBeenCalledWith("doctor", String(v.doctor._id), "chat:read",
    expect.objectContaining({ by: "patient", otherId: String(v.patient._id) }));
  // Reading your own messages changes nothing.
  expect((await h.api().post(`/api/chat/${v.patient._id}/read`).set("Authorization", v.doctorToken)).body.updated).toBe(0);
});

test("older messages load a page at a time", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const Message = mongoose.model("Message");
  const start = Date.now() - 100 * 60000;
  await Message.insertMany(
    Array.from({ length: 60 }, (_, i) => ({
      doctor: v.doctor._id, patient: v.patient._id, from: i % 2 ? "doctor" : "patient",
      text: `Message ${i}`, createdAt: new Date(start + i * 60000),
    }))
  );
  const first = (await thread(v.patientToken, v.doctor._id)).body;
  expect(first.messages).toHaveLength(50);
  expect(first.messages[0].text).toBe("Message 10");
  expect(first.messages[49].text).toBe("Message 59");
  expect(first.hasMore).toBe(true);
  const older = (await thread(v.patientToken, v.doctor._id, `?before=${encodeURIComponent(first.messages[0].createdAt)}`)).body;
  expect(older.messages.map((m) => m.text)).toEqual(Array.from({ length: 10 }, (_, i) => `Message ${i}`));
  expect(older.hasMore).toBe(false);
  await thread(v.patientToken, v.doctor._id, "?before=not-a-date").expect(400);
});

test("messages are checked", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  expect((await send(v.patientToken, v.doctor._id, "   ").expect(400)).body.error).toBe("Write a message first.");
  expect((await send(v.patientToken, v.doctor._id, "x".repeat(2001)).expect(400)).body.error).toBe("Keep messages under 2000 characters.");
  await send(v.patientToken, v.doctor._id, 42).expect(400);
});

test("sending too fast is slowed down", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  for (let i = 0; i < 20; i += 1) await send(v.patientToken, v.doctor._id, `Line ${i}`).expect(201);
  expect((await send(v.patientToken, v.doctor._id, "One more").expect(429)).body.error)
    .toBe("You're sending messages too fast. Wait a moment and try again.");
});

test("you can only message people you've had a visit with", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const { token: strangerDocToken, doctor: strangerDoc } = await h.signUpAndLoginDoctor({ email: "stranger.doc@example.com" });
  const { token: strangerToken } = await h.signUpAndLoginPatient({ email: "stranger@example.com" });
  expect((await send(v.patientToken, strangerDoc._id, "Hi").expect(404)).body.error).toBe("You can message doctors you've booked with.");
  await send(strangerDocToken, v.patient._id, "Hi").expect(404);
  await thread(strangerToken, v.doctor._id).expect(404);
  await send(v.patientToken, "not-an-id", "Hi").expect(404);
  await h.api().get("/api/chat/conversations").expect(401);
  await list(h.tokenFor(new mongoose.Types.ObjectId(), "admin")).expect(403);
});
