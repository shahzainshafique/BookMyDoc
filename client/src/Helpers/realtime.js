import { io } from "socket.io-client";

const url = import.meta.env.VITE_BACKEND_URL;

// One Socket.IO connection per signed-in account, shared by every part of
// the page that wants live updates (chat messages, read receipts, typing).
let socket = null;
let socketToken = null;

export const getSocket = (token) => {
  if (!token) return null;
  if (socket && socketToken === token) return socket;
  if (socket) socket.close();
  socketToken = token;
  socket = io(url, { auth: { token }, transports: ["websocket", "polling"] });
  return socket;
};

// On log out.
export const closeRealtime = () => {
  if (socket) socket.close();
  socket = null;
  socketToken = null;
};
