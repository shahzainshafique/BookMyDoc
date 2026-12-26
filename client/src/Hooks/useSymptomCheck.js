import { useEffect, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";

const url = import.meta.env.VITE_BACKEND_URL;

const useSymptomCheck = () => {
  const token = useSelector((state) => state.auth.token);
  const [examples, setExamples] = useState([]);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${url}/api/symptoms/examples`, { headers: { Authorization: token } })
      .then(({ data }) => !cancelled && setExamples(data))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  const check = async (body) => {
    try {
      const { data } = await axios.post(`${url}/api/symptoms/check`, body, { headers: { Authorization: token } });
      return data;
    } catch (error) {
      return { error: error?.response?.data?.error || "Couldn't check your symptoms. Try again." };
    }
  };

  return { examples, check };
};

export default useSymptomCheck;
