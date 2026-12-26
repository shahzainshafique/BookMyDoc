const http = require("http");
const { io: connect } = require("socket.io-client");
const h = require("./helpers");
const app = require("../app");
const realtime = require("../lib/realtime");
const chat = require("../controller/chat.controller");

let server;
let base;
const sockets = [];

beforeAll(async () => {
  await h.startDb();
  server = http.createServer(app);
  realtime.attach(server, { canReach: (user, to) => chat.pairFor(user, to) });
  await new Promise((resolve) => server.listen(0, resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.close());
  chat.resetRateLimit();
  await h.clearDb();
});
afterAll(async () => {
  await realtime.close();
  await new Promise((resolve) => server.close(resolve));
  await h.stopDb();
});
beforeEach(h.quietConsole);

const open = (token) =>
  new Promise((resolve, reject) => {
    const s = connect(base, { auth: { token }, transports: ["websocket"], reconnection: false });
    sockets.push(s);
    s.on("connect", () => resolve(s));
    s.on("connect_error", reject);
  });
const next = (socket, event) => new Promise((resolve) => socket.once(event, resolve));

test("a message arrives live on the other side, and so does its read receipt", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const doctorSocket = await open(v.doctorToken);
  const patientSocket = await open(v.patientToken);

  const arrived = next(doctorSocket, "chat:message");
  const echoed = next(patientSocket, "chat:message");
  await h.api().post(`/api/chat/${v.doctor._id}/messages`).set("Authorization", v.patientToken).send({ text: "Hello" }).expect(201);
  expect(await arrived).toMatchObject({ from: "patient", text: "Hello" });
  expect((await echoed).text).toBe("Hello");

  const receipt = next(patientSocket, "chat:read");
  await h.api().post(`/api/chat/${v.patient._id}/read`).set("Authorization", v.doctorToken).expect(200);
  expect(await receipt).toMatchObject({ by: "doctor", otherId: String(v.doctor._id) });
});

test("typing notices reach only the person in the conversation", async () => {
  const v = await h.visitOn("2026-01-05", "completed");
  const doctorSocket = await open(v.doctorToken);
  const patientSocket = await open(v.patientToken);
  const typing = next(doctorSocket, "chat:typing");
  patientSocket.emit("chat:typing", { to: String(v.doctor._id) });
  expect(await typing).toEqual({ from: String(v.patient._id) });

  // To a doctor they've never booked with: nothing is passed on.
  const { token: otherDocToken, doctor: otherDoc } = await h.signUpAndLoginDoctor({ email: "other.doc@example.com" });
  const otherSocket = await open(otherDocToken);
  let got = false;
  otherSocket.on("chat:typing", () => (got = true));
  await new Promise((r) => setTimeout(r, 1100));
  patientSocket.emit("chat:typing", { to: String(otherDoc._id) });
  await new Promise((r) => setTimeout(r, 300));
  expect(got).toBe(false);
});

test("a socket needs a valid doctor or patient token", async () => {
  await expect(open("nonsense")).rejects.toThrow("Invalid Token");
  const mongoose = require("mongoose");
  await expect(open(h.tokenFor(new mongoose.Types.ObjectId(), "admin"))).rejects.toThrow("Forbidden");
});
