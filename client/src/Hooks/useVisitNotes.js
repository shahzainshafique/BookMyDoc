import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";

const url = import.meta.env.VITE_BACKEND_URL;

// One visit's notes: whether they're being taken, the transcript and the
// notes themselves (what the signed-in side may see). `pollMs` keeps it
// fresh during a call, so each side sees the other's choices.
const useVisitNotes = (appointmentId, { pollMs = 0 } = {}) => {
  const token = useSelector((state) => state.auth.token);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const base = `${url}/api/visits/${encodeURIComponent(appointmentId)}/notes`;
  const headers = { Authorization: token };
  const live = useRef(true);

  const load = useCallback(async () => {
    try {
      const { data: body } = await axios.get(base, { headers: { Authorization: token } });
      if (live.current) {
        setData((old) => ({ ...old, ...body }));
        setError("");
      }
    } catch (e) {
      if (live.current) setError(e?.response?.data?.error || "Couldn't load the visit notes.");
    }
  }, [base, token]);

  useEffect(() => {
    live.current = true;
    load();
    if (!pollMs) return () => (live.current = false);
    const timer = setInterval(load, pollMs);
    return () => {
      live.current = false;
      clearInterval(timer);
    };
  }, [load, pollMs]);

  // Sends an action; on success merges the answer into the state and
  // returns it, on failure throws the server's message.
  const send = async (method, path, body) => {
    try {
      const { data: answer } = await axios({ method, url: `${base}${path}`, data: body, headers });
      if (live.current && answer && typeof answer === "object" && "state" in answer) setData((old) => ({ ...old, ...answer }));
      return answer;
    } catch (e) {
      throw new Error(e?.response?.data?.error || "That didn't work. Try again.");
    }
  };

  return {
    data,
    error,
    reload: load,
    request: () => send("post", "/request"),
    consent: (agree) => send("post", "/consent", { agree }),
    stop: () => send("post", "/stop"),
    addLine: (text) => send("post", "/segments", { text }),
    draft: () => send("post", "/draft"),
    save: (notes, share) => send("put", "", { notes, share }),
  };
};

export default useVisitNotes;
