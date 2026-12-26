import PropTypes from "prop-types";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import useActiveNavInView from "../../../../Hooks/useActiveNavInView";
import { useDispatch, useSelector } from "react-redux";
import { RxMagnifyingGlass, RxCalendar, RxFileText, RxActivityLog, RxQuestionMarkCircled, RxExit, RxChatBubble } from "react-icons/rx";
import { deleteCookie } from "../../../../Helpers/cookies";
import { logoutSuccess } from "../../../../Features/authSlice";
import { closeRealtime } from "../../../../Helpers/realtime";
import useUnreadMessages from "../../../../Hooks/useUnreadMessages";
import UnreadBadge from "../../../chat/UnreadBadge";
import Avatar from "../../doctor/workspace/Avatar";

const NAV = [
  { name: "Find a doctor", icon: RxMagnifyingGlass, url: "/patientdash" },
  { name: "Check symptoms", icon: RxQuestionMarkCircled, url: "/patient/symptoms" },
  { name: "My appointments", icon: RxCalendar, url: "/patient/appointments" },
  { name: "Messages", icon: RxChatBubble, url: "/patient/messages", badge: true },
  { name: "My health", icon: RxActivityLog, url: "/patient/timeline" },
  { name: "Lab reports", icon: RxFileText, url: "/patient/reports" },
];

// The patient's side: the same forest sidebar as the doctor's (a top bar on
// small screens) and the page on a sage background.
const PatientShell = ({ children }) => {
  const navigate = useNavigate();
  const navRef = useActiveNavInView(useLocation().pathname);
  const dispatch = useDispatch();
  const name = useSelector((state) => state.auth.patientName);

  const unread = useUnreadMessages();

  const logout = () => {
    closeRealtime();
    deleteCookie("authToken");
    deleteCookie("userType");
    dispatch(logoutSuccess());
    navigate("/patient/login");
  };

  return (
    <div className="min-h-screen bg-sage-100 font-geist text-forest flex flex-col lg:flex-row gap-4 lg:gap-5 p-3 sm:p-5">
      <aside className="lg:w-[232px] lg:flex-none lg:sticky lg:top-5 lg:h-[calc(100vh-40px)] rounded-[28px] bg-forest text-white px-3.5 py-4 lg:py-6 flex flex-col gap-1">
        <div className="flex items-center justify-between px-3 lg:pb-6">
          <span className="font-display text-2xl font-bold tracking-tight">bookmydoc</span>
          <button
            type="button"
            onClick={logout}
            className="lg:hidden h-10 px-4 rounded-full text-sm font-medium text-forest-200 hover:bg-forest-800"
          >
            Log out
          </button>
        </div>
        <nav ref={navRef} aria-label="Patient" className="flex lg:flex-col gap-1 overflow-x-auto pt-2 lg:pt-0">
          {NAV.map(({ name: label, icon: Icon, url, badge }) => (
            <NavLink
              key={url}
              to={url}
              className={({ isActive }) =>
                `flex items-center gap-3 h-11 px-4 rounded-full text-[14.5px] whitespace-nowrap transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-coral-300 ${
                  isActive
                    ? "bg-coral text-white font-semibold"
                    : "text-forest-200 font-medium hover:bg-forest-800 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon aria-hidden="true" className="text-lg" />
                  {label}
                  {badge && <UnreadBadge count={unread} active={isActive} />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden lg:flex items-center gap-3 px-2 pt-1 mt-auto">
          <Avatar name={name} tone="coral" size="md" />
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold truncate">{name || "Patient"}</div>
            <div className="text-[12.5px] text-forest-200">Patient</div>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Log out"
            title="Log out"
            className="h-9 w-9 rounded-full flex items-center justify-center text-forest-200 hover:bg-forest-800 hover:text-white"
          >
            <RxExit aria-hidden="true" />
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 flex flex-col gap-4 lg:gap-5">{children}</main>
    </div>
  );
};

PatientShell.propTypes = {
  children: PropTypes.node,
};

export default PatientShell;
