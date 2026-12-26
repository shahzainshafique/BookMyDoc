import { useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";

const url = import.meta.env.VITE_BACKEND_URL;
let cached = null;

// Whether this server has video visits switched on. Asked once per page load.
const useVideoEnabled = () => {
  const token = useSelector((state) => state.auth.token);
  const [enabled, setEnabled] = useState(cached?.value ?? false);

  useEffect(() => {
    if (!token) return undefined;
    let live = true;
    if (!cached) {
      cached = {
        value: false,
        promise: axios
          .get(`${url}/api/visits/config`, { headers: { Authorization: token } })
          .then(({ data }) => (cached.value = Boolean(data.enabled)))
          .catch(() => {
            cached = null;
            return false;
          }),
      };
    }
    (cached?.promise || Promise.resolve(false)).then((v) => live && setEnabled(v));
    return () => {
      live = false;
    };
  }, [token]);

  return enabled;
};

export default useVideoEnabled;
