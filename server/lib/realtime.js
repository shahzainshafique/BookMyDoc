const jwt = require("jsonwebtoken");

// Live updates over Socket.IO. Each signed-in browser joins a room for its
// account; the API sends events there. Without an attached server (tests,
// scripts) sending does nothing.
let io = null;

const roomFor = (role, id) => `${role}:${id}`;

const emitTo = (role, id, event, payload) => {
  if (io) io.to(roomFor(role, String(id))).emit(event, payload);
};

// `onTyping(user, toId)` decides whether a typing notice may be passed on
// and returns the other side's role, or null.
const attach = (httpServer, { origins, canReach } = {}) => {
  const { Server } = require("socket.io");
  io = new Server(httpServer, {
    cors: { origin: origins && origins.length ? origins : process.env.NODE_ENV === "production" ? false : true },
    serveClient: false,
  });

  io.use((socket, next) => {
    const raw = socket.handshake.auth?.token || "";
    const token = raw.startsWith("Bearer ") ? raw.slice(7) : raw;
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      if (!user.id || !["doctor", "patient"].includes(user.role)) return next(new Error("Forbidden"));
      socket.data.user = { id: String(user.id), role: user.role };
      return next();
    } catch {
      return next(new Error("Invalid Token"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role } = socket.data.user;
    socket.join(roomFor(role, id));
    let lastTyping = 0;
    socket.on("chat:typing", async (payload) => {
      const to = typeof payload?.to === "string" ? payload.to : "";
      const now = Date.now();
      if (!to || now - lastTyping < 1000 || !canReach) return;
      lastTyping = now;
      try {
        if (await canReach(socket.data.user, to)) {
          emitTo(role === "doctor" ? "patient" : "doctor", to, "chat:typing", { from: id });
        }
      } catch {
        /* a typing notice is best-effort */
      }
    });
  });
  return io;
};

const close = () =>
  new Promise((resolve) => {
    if (!io) return resolve();
    const current = io;
    io = null;
    return current.close(() => resolve());
  });

module.exports = { attach, emitTo, close, roomFor };
