import { useEffect, useState } from "react";
import { localDayKey } from "../../../../Helpers/dates";

// Today's day key and minutes since midnight, refreshed every minute.
const read = () => {
  const d = new Date();
  return { today: localDayKey(d), minutes: d.getHours() * 60 + d.getMinutes() };
};

const useNow = () => {
  const [now, setNow] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setNow(read()), 60 * 1000);
    return () => clearInterval(id);
  }, []);
  return now;
};

export default useNow;
