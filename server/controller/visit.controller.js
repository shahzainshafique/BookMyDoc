const { AccessToken } = require("livekit-server-sdk");
const { findVisit, isToday } = require("../lib/visits");

const settings = () => ({
  url: process.env.LIVEKIT_URL,
  key: process.env.LIVEKIT_API_KEY,
  secret: process.env.LIVEKIT_API_SECRET,
});
const videoEnabled = () => {
  const s = settings();
  return Boolean(s.url && s.key && s.secret);
};

exports.getConfig = (req, res) => res.status(200).send({ enabled: videoEnabled() });

// A token for the video room of one appointment. Only the doctor and the
// patient on it get one, only while it is open, and only on its day (a day
// either side of the server's UTC date, so every time zone is covered; the
// app shows the button on the visitor's own "today").
exports.joinVisit = async (req, res) => {
  try {
    if (!videoEnabled()) return res.status(503).send({ error: "Video visits aren't switched on for this server." });
    const visit = await findVisit(req.user, req.params.appointmentId);
    if (!visit) return res.status(404).send({ error: "Visit not found" });

    const { appt } = visit;
    if (appt.appointmentStatus === "cancelled") return res.status(409).send({ error: "This visit was cancelled." });
    if (appt.appointmentStatus === "completed") return res.status(409).send({ error: "This visit has ended." });
    if (!isToday(appt)) {
      return res.status(409).send({ error: "You can join on the day of the visit." });
    }

    const room = `visit-${appt.appointmentId}`;
    const s = settings();
    const at = new AccessToken(s.key, s.secret, {
      identity: `${req.user.role}:${req.user.id}`,
      name: visit.name,
      ttl: "2h",
    });
    at.addGrant({ roomJoin: true, room, canPublish: true, canSubscribe: true, canPublishData: true });
    return res.status(200).send({
      url: s.url,
      token: await at.toJwt(),
      room,
      name: visit.name,
      otherName: visit.otherName,
    });
  } catch (error) {
    console.error("Error joining video visit:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
