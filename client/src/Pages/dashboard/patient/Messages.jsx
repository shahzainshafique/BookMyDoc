import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import ChatView from "../../../Components/chat/ChatView";

const Messages = () => (
  <PatientShell>
    <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Messages</h1>
    <ChatView role="patient" />
  </PatientShell>
);

export default Messages;
