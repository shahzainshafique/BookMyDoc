import DoctorShell from "../../../Components/dashboard/doctor/workspace/DoctorShell";
import ChatView from "../../../Components/chat/ChatView";

const DoctorMessages = () => (
  <DoctorShell>
    <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Messages</h1>
    <ChatView role="doctor" />
  </DoctorShell>
);

export default DoctorMessages;
