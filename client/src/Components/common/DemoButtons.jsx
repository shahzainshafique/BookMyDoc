import { useState } from "react";
import PropTypes from "prop-types";
import useAuthCall from "../../Hooks/useAuthCall";

const ROLES = [
  { role: "doctor", label: "Try the demo as a doctor" },
  { role: "patient", label: "Try the demo as a patient" },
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
          className="h-12 px-6 rounded-full text-sm font-semibold bg-sage-100 text-forest hover:bg-sage-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:opacity-60 disabled:cursor-wait"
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
