const mongoose = require("mongoose");
const Message = require("../models/Message.model");
const Doctor = require("../models/Doctors.model");
const Patient = require("../models/Patients.model");
const realtime = require("../lib/realtime");

const MAX_TEXT = 2000;
const PAGE = 50;
const RATE = { limit: 20, windowMs: 60 * 1000 };
const sent = new Map();

const other = (role) => (role === "doctor" ? "patient" : "doctor");

// The doctor and patient ids of a conversation between the signed-in user
// and `otherId`, if the two have had an appointment together.
const pairFor = async (user, otherId) => {
  if (!mongoose.Types.ObjectId.isValid(otherId)) return null;
  if (user.role === "patient") {
    const ok = await Patient.exists({ _id: user.id, "appointments.doctor": otherId });
    return ok ? { doctor: new mongoose.Types.ObjectId(otherId), patient: new mongoose.Types.ObjectId(user.id) } : null;
  }
  const ok = await Doctor.exists({ _id: user.id, "appointments.patient": otherId });
  return ok ? { doctor: new mongoose.Types.ObjectId(user.id), patient: new mongoose.Types.ObjectId(otherId) } : null;
};
exports.pairFor = pairFor;

const notFound = (req, res) =>
  res.status(404).send({
    error: req.user.role === "patient" ? "You can message doctors you've booked with." : "You can message your own patients.",
  });

const toJson = (m) => ({
  _id: String(m._id),
  doctor: String(m.doctor),
  patient: String(m.patient),
  from: m.from,
  text: m.text,
  createdAt: m.createdAt,
  readAt: m.readAt || null,
});

const tooFast = (userId, now = Date.now()) => {
  const recent = (sent.get(userId) || []).filter((t) => now - t < RATE.windowMs);
  if (recent.length >= RATE.limit) {
    sent.set(userId, recent);
    return true;
  }
  recent.push(now);
  sent.set(userId, recent);
  return false;
};
exports.resetRateLimit = () => sent.clear();

const guard = (handler) => async (req, res) => {
  try {
    return await handler(req, res);
  } catch (error) {
    console.error("Error in chat:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};

// Everyone the user has had an appointment with, newest conversation first.
exports.listConversations = guard(async (req, res) => {
  const me = new mongoose.Types.ObjectId(req.user.id);
  const isPatient = req.user.role === "patient";
  const self = isPatient
    ? await Patient.findById(me, "appointments.doctor").populate("appointments.doctor", "firstname lastname specialization").lean()
    : await Doctor.findById(me, "appointments.patient").populate("appointments.patient", "firstname lastname").lean();
  if (!self) return res.status(200).send([]);

  const people = new Map();
  for (const a of self.appointments || []) {
    const p = isPatient ? a.doctor : a.patient;
    if (p && p._id && !people.has(String(p._id))) people.set(String(p._id), p);
  }
  if (!people.size) return res.status(200).send([]);

  const mine = isPatient ? "patient" : "doctor";
  const theirs = other(mine);
  const ids = [...people.keys()].map((id) => new mongoose.Types.ObjectId(id));
  const stats = await Message.aggregate([
    { $match: { [mine]: me, [theirs]: { $in: ids } } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: `$${theirs}`,
        last: { $first: { text: "$text", from: "$from", createdAt: "$createdAt" } },
        unread: { $sum: { $cond: [{ $and: [{ $eq: ["$from", theirs] }, { $eq: ["$readAt", null] }] }, 1, 0] } },
      },
    },
  ]);
  const byId = new Map(stats.map((s) => [String(s._id), s]));

  const name = (p) => `${p.firstname || ""} ${p.lastname || ""}`.trim();
  const list = [...people.values()].map((p) => {
    const s = byId.get(String(p._id));
    return {
      other: {
        _id: String(p._id),
        firstname: p.firstname,
        lastname: p.lastname,
        ...(isPatient ? { specialization: p.specialization || "" } : {}),
      },
      last: s ? s.last : null,
      unread: s ? s.unread : 0,
      sortName: name(p),
    };
  });
  list.sort((a, b) => {
    const at = a.last ? new Date(a.last.createdAt).getTime() : 0;
    const bt = b.last ? new Date(b.last.createdAt).getTime() : 0;
    return bt - at || a.sortName.localeCompare(b.sortName);
  });
  return res.status(200).send(list.map(({ sortName, ...c }) => c));
});

exports.unreadCount = guard(async (req, res) => {
  const mine = req.user.role;
  const count = await Message.countDocuments({ [mine]: req.user.id, from: other(mine), readAt: null });
  return res.status(200).send({ count });
});

exports.getMessages = guard(async (req, res) => {
  const pair = await pairFor(req.user, req.params.otherId);
  if (!pair) return notFound(req, res);
  const filter = { ...pair };
  if (req.query.before !== undefined) {
    const before = new Date(String(req.query.before));
    if (Number.isNaN(before.getTime())) return res.status(400).send({ error: "Invalid 'before' date" });
    filter.createdAt = { $lt: before };
  }
  const rows = await Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(PAGE + 1).lean();
  const hasMore = rows.length > PAGE;
  const messages = rows.slice(0, PAGE).reverse().map(toJson);

  const otherDoc =
    req.user.role === "patient"
      ? await Doctor.findById(pair.doctor, "firstname lastname specialization").lean()
      : await Patient.findById(pair.patient, "firstname lastname").lean();
  return res.status(200).send({
    other: otherDoc
      ? { _id: String(otherDoc._id), firstname: otherDoc.firstname, lastname: otherDoc.lastname, specialization: otherDoc.specialization }
      : null,
    messages,
    hasMore,
  });
});

exports.sendMessage = guard(async (req, res) => {
  const raw = req.body?.text;
  if (typeof raw !== "string") return res.status(400).send({ error: "Write a message first." });
  const text = raw.trim();
  if (!text) return res.status(400).send({ error: "Write a message first." });
  if (text.length > MAX_TEXT) return res.status(400).send({ error: `Keep messages under ${MAX_TEXT} characters.` });
  const pair = await pairFor(req.user, req.params.otherId);
  if (!pair) return notFound(req, res);
  if (tooFast(req.user.id)) {
    return res.status(429).send({ error: "You're sending messages too fast. Wait a moment and try again." });
  }

  const message = toJson(await Message.create({ ...pair, from: req.user.role, text }));
  realtime.emitTo("doctor", message.doctor, "chat:message", message);
  realtime.emitTo("patient", message.patient, "chat:message", message);
  return res.status(201).send(message);
});

// Marks the other side's messages in this conversation as read.
exports.markRead = guard(async (req, res) => {
  const pair = await pairFor(req.user, req.params.otherId);
  if (!pair) return notFound(req, res);
  const at = new Date();
  const { modifiedCount } = await Message.updateMany(
    { ...pair, from: other(req.user.role), readAt: null },
    { $set: { readAt: at } }
  );
  if (modifiedCount) {
    const theirs = other(req.user.role);
    realtime.emitTo(theirs, String(pair[theirs]), "chat:read", { by: req.user.role, otherId: req.user.id, at });
  }
  return res.status(200).send({ updated: modifiedCount });
});
