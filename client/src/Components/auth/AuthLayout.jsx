import PropTypes from "prop-types";
import { Link, NavLink } from "react-router-dom";
import AuthShowcase from "./AuthShowcase";

const ROUTES = {
  login: { patient: "/patient/login", doctor: "/logindoc" },
  signup: { patient: "/patient/signup", doctor: "/regdoc" },
};

// Sign-in and sign-up pages: a forest panel showing the product on the left
// (large screens only) and the form on the right.
const AuthLayout = ({ role, mode, title, subtitle, children, wide = false }) => (
  <div className="min-h-screen bg-sage-100 font-geist text-forest p-3 sm:p-5 flex gap-5">
    <aside className="hidden lg:flex w-[46%] max-w-[640px] flex-none sticky top-5 h-[calc(100vh-40px)] rounded-[28px] bg-forest text-white p-10 xl:p-12 flex-col justify-between overflow-hidden">
      <Link to="/" className="font-display text-2xl font-bold tracking-tight self-start">
        bookmydoc
      </Link>
      <AuthShowcase role={role} />
      <p className="text-[13px] text-forest-300">Demo data is made up. Nothing here is medical advice.</p>
    </aside>

    <main className="flex-1 min-w-0 flex flex-col">
      <div className="flex items-center justify-between gap-3 px-1 sm:px-2 py-2">
        <Link to="/" className="lg:invisible font-display text-2xl font-bold tracking-tight">
          bookmydoc
        </Link>
        {mode && (
          <nav aria-label="Account type" className="flex p-1 rounded-full bg-white">
            {["patient", "doctor"].map((r) => (
              <NavLink
                key={r}
                to={ROUTES[mode][r]}
                className={({ isActive }) =>
                  `h-9 px-4 rounded-full text-[13.5px] font-semibold flex items-center capitalize transition-colors ${
                    isActive ? "bg-forest text-white" : "text-forest-600 hover:bg-sage-100"
                  }`
                }
              >
                {r}
              </NavLink>
            ))}
          </nav>
        )}
      </div>
      <div className="flex-1 flex items-center justify-center py-6 sm:py-10">
        <div className={`w-full ${wide ? "max-w-[560px]" : "max-w-[440px]"}`}>
          <h1 className="font-display text-[34px] sm:text-[40px] font-bold tracking-[-0.04em] leading-[1.05]">
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-[15px] text-forest-600">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </main>
  </div>
);

AuthLayout.propTypes = {
  role: PropTypes.oneOf(["doctor", "patient"]).isRequired,
  mode: PropTypes.oneOf(["login", "signup"]),
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.node,
  children: PropTypes.node,
  wide: PropTypes.bool,
};

export default AuthLayout;
