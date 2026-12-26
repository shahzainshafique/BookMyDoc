import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { isWorking } from "../Helpers/reports";

const url = import.meta.env.VITE_BACKEND_URL;
const POLL_MS = 3000;
const errorOf = (error, fallback) => ({ error: error?.response?.data?.error || fallback });

// The signed-in user's lab reports (a doctor's: optionally one patient's),
// kept fresh while any of them is still being read.
const useReports = ({ patientId } = {}) => {
  const token = useSelector((state) => state.auth.token);
  const [reports, setReports] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const timer = useRef(null);

  const headers = { Authorization: token };

  const load = useCallback(async () => {
    try {
      const params = patientId ? `?patientId=${encodeURIComponent(patientId)}` : "";
      const { data } = await axios.get(`${url}/api/reports${params}`, { headers: { Authorization: token } });
      setReports(data);
      setLoadError(false);
      return data;
    } catch {
      setLoadError(true);
      return null;
    }
  }, [token, patientId]);

  useEffect(() => {
    setReports(null);
    load();
  }, [load]);

  // Poll while a summary is being made.
  useEffect(() => {
    clearTimeout(timer.current);
    if (reports && isWorking(reports)) timer.current = setTimeout(load, POLL_MS);
    return () => clearTimeout(timer.current);
  }, [reports, load]);

  const upload = async (file, forPatientId) => {
    const form = new FormData();
    form.append("file", file);
    if (forPatientId) form.append("patientId", forPatientId);
    try {
      const { data } = await axios.post(`${url}/api/reports`, form, { headers });
      setReports((list) => [data, ...(list || [])]);
      return data;
    } catch (error) {
      return errorOf(error, "Couldn't upload the file. Try again.");
    }
  };

  const retry = async (id) => {
    try {
      const { data } = await axios.post(`${url}/api/reports/${id}/retry`, null, { headers });
      setReports((list) => list.map((r) => (r._id === id ? data : r)));
      return data;
    } catch (error) {
      return errorOf(error, "Couldn't try again. Refresh the page.");
    }
  };

  const remove = async (id) => {
    try {
      await axios.delete(`${url}/api/reports/${id}`, { headers });
      setReports((list) => list.filter((r) => r._id !== id));
      return {};
    } catch (error) {
      return errorOf(error, "Couldn't delete the report.");
    }
  };

  // Opens the original file in a new tab. The file needs the sign-in token,
  // so it's fetched here and handed to the browser as a blob.
  const openOriginal = async (report) => {
    const tab = window.open("", "_blank");
    try {
      const { data } = await axios.get(`${url}/api/reports/${report._id}/file`, { headers, responseType: "blob" });
      const href = URL.createObjectURL(data);
      if (tab) tab.location.href = href;
      else window.location.assign(href);
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
      return {};
    } catch (error) {
      if (tab) tab.close();
      return errorOf(error, "Couldn't open the file.");
    }
  };

  return { reports, loadError, reload: load, upload, retry, remove, openOriginal };
};

export default useReports;
