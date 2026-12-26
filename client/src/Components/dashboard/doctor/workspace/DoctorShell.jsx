import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import useActiveNavInView from "../../../../Hooks/useActiveNavInView";
import { useDispatch, useSelector } from "react-redux";
import { RxDashboard, RxCalendar, RxBarChart, RxFileText, RxPerson, RxPeople, RxExit, RxChatBubble } from "react-icons/rx";
import { deleteCookie } from "../../../../Helpers/cookies";
import { logoutSuccess } from "../../../../Features/authSlice";
import { closeRealtime } from "../../../../Helpers/realtime";
import useUnreadMessages from "../../../../Hooks/useUnreadMessages";
import UnreadBadge from "../../../chat/UnreadBadge";
import useDocCall from "../../../../Hooks/useDocCall";
import { compactHours, hoursOrDefault } from "../../../../Helpers/hours";
import Avatar from "./Avatar";

const NAV = [
  { name: "Dashboard", icon: RxDashboard, url: "/docdash" },
  { name: "Calendar", icon: RxCalendar, url: "/doctor/calendar" },
  { name: "Statistics", icon: RxBarChart, url: "/doctor/statistics" },
  { name: "Messages", icon: RxChatBubble, url: "/doctor/messages", badge: true },
  { name: "Patient records", icon: RxPeople, url: "/doctor/patients" },
  { name: "Lab reports", icon: RxFileText, url: "/doctor/reports" },
  { name: "Profile", icon: RxPerson, url: "/doctor/profile" },
];

// The doctor's workspace: a forest sidebar (a top bar on small screens) and
// the page on a sage background.
const DoctorShell = ({ children }) => {
  const navigate = useNavigate();
  const navRef = useActiveNavInView(useLocation().pathname);
  const dispatch = useDispatch();
  const { getProfile } = useDocCall();
  const docName = useSelector((state) => state.auth.doctorName);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getProfile()
      .then((doctor) => {
        if (!cancelled) setProfile(doctor);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [getProfile]);

  const unread = useUnreadMessages();

  const logout = () => {
    closeRealtime();
    deleteCookie("authToken");
    deleteCookie("userType");
    dispatch(logoutSuccess());
    navigate("/logindoc");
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
        <nav ref={navRef} aria-label="Doctor" className="flex lg:flex-col gap-1 overflow-x-auto pt-2 lg:pt-0">
          {NAV.map(({ name, icon: Icon, url, badge }) => (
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
                  {name}
                  {badge && <UnreadBadge count={unread} active={isActive} />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="hidden lg:flex flex-col gap-3 mt-auto">
          {profile && (
            <div className="rounded-[22px] bg-forest-800 p-4">
              <div className="text-[13px] text-forest-200">Working hours</div>
              <div className="text-[14.5px] font-semibold mt-1 leading-snug">
                {compactHours(hoursOrDefault(profile.availableSlots))}
              </div>
              <NavLink
                to="/doctor/profile"
                className="inline-block mt-3 text-[13px] font-semibold text-coral-300 hover:underline"
              >
                Edit hours
              </NavLink>
            </div>
          )}
          <div className="flex items-center gap-3 px-2 pt-1">
            <Avatar name={docName} tone="coral" size="md" />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold truncate">Dr. {docName}</div>
              <div className="text-[12.5px] text-forest-200 truncate">
                {profile?.specialization || "Doctor"}
              </div>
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
        </div>
      </aside>
      <main className="flex-1 min-w-0 flex flex-col gap-4 lg:gap-5">{children}</main>
    </div>
  );
};

DoctorShell.propTypes = {
  children: PropTypes.node,
};

export default DoctorShell;
