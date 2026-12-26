import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";

const url = import.meta.env.VITE_BACKEND_URL;

// A patient's timeline: their own, or for a doctor, one patient's.
const useTimeline = (patientId) => {
  const token = useSelector((state) => state.auth.token);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const query = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
      const { data: body } = await axios.get(`${url}/api/timeline${query}`, { headers: { Authorization: token } });
      setData(body);
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't load the timeline.");
    }
  }, [token, patientId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  return { data, error, reload: load };
};

export default useTimeline;
