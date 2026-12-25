import { useEffect, useState } from "react";
import {
  FaUserInjured,
  FaCalendarDay,
  FaCalendarAlt,
  FaCheckCircle,
} from "react-icons/fa";
import useDocCall from "../../../../Hooks/useDocCall";

const CARDS = [
  { key: "patients", name: "Patients", icon: <FaUserInjured /> },
  { key: "today", name: "Today", icon: <FaCalendarDay /> },
  { key: "upcoming", name: "Upcoming", icon: <FaCalendarAlt /> },
  { key: "completed", name: "Completed", icon: <FaCheckCircle /> },
];

const DocDashStats = () => {
  const { getStats } = useDocCall();
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch((error) => {
        console.error("Error loading stats:", error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [getStats]);

  const valueFor = (key) => {
    if (failed) return "–";
    if (!stats) return "…";
    return stats[key] ?? 0;
  };

  return (
    <div className="flex flex-col space-y-4">
      <h1 className="font-semibold text-2xl">Statistics</h1>
      <div className="flex flex-row items-center justify-evenly p-6 rounded-2xl bg-white space-x-5">
        {CARDS.map((card) => (
          <div key={card.key} className="flex flex-row items-center space-x-4">
            <span className="text-4xl">{card.icon}</span>
            <div className="flex flex-col">
              <h1 className="text-2xl" data-testid={`stat-${card.key}`}>
                {valueFor(card.key)}
              </h1>
              {card.name}
            </div>
          </div>
        ))}
      </div>
      {failed && (
        <p className="text-sm text-red-500">Couldn&apos;t load statistics.</p>
      )}
    </div>
  );
};

export default DocDashStats;
