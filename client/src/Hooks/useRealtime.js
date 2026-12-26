import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { getSocket } from "../Helpers/realtime";

// Calls handlers[event](payload) for live events while mounted. "connect"
// fires on every (re)connection, so a page can catch up on what it missed.
const useRealtime = (handlers) => {
  const token = useSelector((state) => state.auth.token);
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return undefined;
    const events = Object.keys(ref.current);
    const bound = events.map((event) => {
      const fn = (payload) => ref.current[event]?.(payload);
      socket.on(event, fn);
      return [event, fn];
    });
    return () => bound.forEach(([event, fn]) => socket.off(event, fn));
    // The event names are fixed for a component's life.
  }, [token]);

  return () => getSocket(token);
};

export default useRealtime;
