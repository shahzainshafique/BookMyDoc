import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import useRealtime from "./useRealtime";

const url = import.meta.env.VITE_BACKEND_URL;

// The number of unread chat messages for the nav badge, kept live.
const useUnreadMessages = () => {
  const token = useSelector((state) => state.auth.token);
  const [count, setCount] = useState(0);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await axios.get(`${url}/api/chat/unread`, { headers: { Authorization: token } });
      setCount(data.count || 0);
    } catch {
      /* the badge is best-effort */
    }
  }, [token]);

  useEffect(() => {
    load();
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    const onRead = () => load();
    window.addEventListener("bmd:chat-read", onRead);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("bmd:chat-read", onRead);
    };
  }, [load]);

  useRealtime({ connect: load, "chat:message": load });
  return count;
};

export default useUnreadMessages;
