import { useState } from "react";
import PropTypes from "prop-types";
import useAuthCall from "../../Hooks/useAuthCall";

const ROLES = [
  { role: "doctor", label: "Try as doctor" },
  { role: "patient", label: "Try as patient" },
];

// One-click sign-in to the seeded demo accounts.
const DemoButtons = ({ only, className = "" }) => {
  const { demoLogin } = useAuthCall();
  const [pending, setPending] = useState(null);

  const start = async (role) => {
    setPending(role);
    try {
      await demoLogin(role);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {ROLES.filter((r) => !only || r.role === only).map(({ role, label }) => (
        <button
          key={role}
          type="button"
          data-testid={`demo-${role}`}
          disabled={pending !== null}
          onClick={() => start(role)}
          className="px-5 py-2.5 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:ring-4 focus:outline-none focus:ring-blue-300 disabled:opacity-60 disabled:cursor-wait"
        >
          {pending === role ? "Opening demo…" : label}
        </button>
      ))}
    </div>
  );
};

DemoButtons.propTypes = {
  only: PropTypes.oneOf(["doctor", "patient"]),
  className: PropTypes.string,
};

export default DemoButtons;
