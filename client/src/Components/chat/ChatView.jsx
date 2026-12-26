import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import axios from "axios";
import { Link, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { RxArrowLeft, RxPaperPlane } from "react-icons/rx";
import Avatar from "../dashboard/doctor/workspace/Avatar";
import useRealtime from "../../Hooks/useRealtime";
import { dayLabel, groupByDay, lastReadMine, mergeMessages, timeOf } from "../../Helpers/chat";

const url = import.meta.env.VITE_BACKEND_URL;
const MAX = 2000;

const displayName = (other, role) =>
  other ? `${role === "patient" ? "Dr. " : ""}${other.firstname || ""} ${other.lastname || ""}`.trim() : "";

const whenLabel = (iso) => {
  const label = dayLabel(iso);
  return label === "Today" ? timeOf(iso) : label === "Yesterday" ? "Yesterday" : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const announceRead = () => window.dispatchEvent(new Event("bmd:chat-read"));

// The conversation list: everyone the user has had a visit with.
const ConversationList = ({ conversations, role, selected, onSelect }) => (
  <ul className="flex flex-col gap-1" aria-label="Conversations">
    {conversations.map((c) => {
      const name = displayName(c.other, role);
      const active = c.other._id === selected;
      return (
        <li key={c.other._id}>
          <button
            type="button"
            onClick={() => onSelect(c.other._id)}
            aria-current={active ? "true" : undefined}
            className={`w-full text-left flex items-center gap-3 rounded-[20px] px-3 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-coral ${
              active ? "bg-sage-200" : "hover:bg-sage-50"
            }`}
            data-testid="conversation"
          >
            <Avatar name={`${c.other.firstname} ${c.other.lastname}`} tone={c.unread ? "coral" : "sage"} size="lg" />
            <span className="flex-1 min-w-0">
              <span className="flex items-baseline justify-between gap-2">
                <span className={`truncate ${c.unread ? "font-bold" : "font-semibold"}`}>{name}</span>
                {c.last && <span className="flex-none text-[12.5px] text-forest-400 tabular-nums">{whenLabel(c.last.createdAt)}</span>}
              </span>
              <span className="flex items-center gap-2">
                <span className={`flex-1 truncate text-[14px] ${c.unread ? "text-forest" : "text-forest-600"}`}>
                  {c.last ? `${c.last.from === role ? "You: " : ""}${c.last.text}` : role === "patient" ? c.other.specialization || "Start a conversation" : "Start a conversation"}
                </span>
                {c.unread > 0 && (
                  <span className="flex-none min-w-[22px] h-[22px] px-1.5 inline-flex items-center justify-center rounded-full bg-coral text-white text-[12px] font-bold">
                    {c.unread}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </span>
            </span>
          </button>
        </li>
      );
    })}
  </ul>
);
ConversationList.propTypes = {
  conversations: PropTypes.array.isRequired,
  role: PropTypes.string.isRequired,
  selected: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
};

// One conversation: history, live updates, and the message box.
const Thread = ({ otherId, role, onBack, onChanged }) => {
  const token = useSelector((state) => state.auth.token);
  const headers = useMemo(() => ({ Authorization: token }), [token]);
  const [other, setOther] = useState(null);
  const [messages, setMessages] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [typing, setTyping] = useState(false);
  const scroller = useRef(null);
  const stickToBottom = useRef(true);
  const keepOffset = useRef(null);
  const typingTimer = useRef(null);
  const loadedOnce = useRef(false);
  const lastTypingSent = useRef(0);
  const box = useRef(null);
  const base = `${url}/api/chat/${encodeURIComponent(otherId)}`;

  const markRead = useCallback(async () => {
    try {
      const { data } = await axios.post(`${base}/read`, null, { headers });
      if (data.updated) {
        announceRead();
        onChanged();
      }
    } catch {
      /* best-effort */
    }
  }, [base, headers, onChanged]);

  const load = useCallback(async () => {
    try {
      const { data } = await axios.get(`${base}/messages`, { headers });
      setOther(data.other);
      setMessages((old) => mergeMessages(old || [], data.messages));
      // A refresh after reconnecting fetches only the newest page; keep
      // what "load earlier" already knows.
      if (!loadedOnce.current) setHasMore(data.hasMore);
      loadedOnce.current = true;
      setError("");
      markRead();
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't load this conversation.");
    }
  }, [base, headers, markRead]);

  useEffect(() => {
    setMessages(null);
    setOther(null);
    setHasMore(false);
    setText("");
    setTyping(false);
    stickToBottom.current = true;
    load();
    // Only when the conversation changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherId]);

  const loadEarlier = async () => {
    if (!messages?.length) return;
    const el = scroller.current;
    keepOffset.current = el ? el.scrollHeight - el.scrollTop : null;
    stickToBottom.current = false;
    try {
      const { data } = await axios.get(`${base}/messages?before=${encodeURIComponent(messages[0].createdAt)}`, { headers });
      setMessages((old) => mergeMessages(old || [], data.messages));
      setHasMore(data.hasMore);
    } catch {
      setError("Couldn't load earlier messages.");
    }
  };

  // Keep the newest message in view, unless the user scrolled up to read.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !messages) return;
    if (keepOffset.current !== null) {
      el.scrollTop = el.scrollHeight - keepOffset.current;
      keepOffset.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing]);

  const theirKey = role === "doctor" ? "patient" : "doctor";
  const inThisThread = (m) => m[theirKey] === otherId;
  const socket = useRealtime({
    "chat:message": (m) => {
      if (!inThisThread(m)) return;
      setMessages((old) => mergeMessages(old || [], [m]));
      if (m.from !== role) {
        setTyping(false);
        markRead();
      }
    },
    "chat:read": (r) => {
      if (r.otherId !== otherId) return;
      setMessages((old) => (old || []).map((m) => (m.from === role && !m.readAt ? { ...m, readAt: r.at } : m)));
    },
    "chat:typing": (t) => {
      if (t.from !== otherId) return;
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 4000);
    },
    connect: () => load(),
  });
  useEffect(() => () => clearTimeout(typingTimer.current), []);

  const onType = (value) => {
    setText(value);
    setSendError("");
    const now = Date.now();
    if (value.trim() && now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now;
      socket()?.emit("chat:typing", { to: otherId });
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    if (body.length > MAX) {
      setSendError(`Keep messages under ${MAX} characters.`);
      return;
    }
    setSending(true);
    setSendError("");
    try {
      const { data } = await axios.post(`${base}/messages`, { text: body }, { headers });
      stickToBottom.current = true;
      setMessages((old) => mergeMessages(old || [], [data]));
      setText("");
      onChanged();
    } catch (e) {
      setSendError(e?.response?.data?.error || "Couldn't send. Check your connection and try again.");
    } finally {
      setSending(false);
      box.current?.focus();
    }
  };

  const name = displayName(other, role);
  const readId = messages ? lastReadMine(messages, role) : null;
  const firstName = other?.firstname || "";

  return (
    <section className="flex flex-col min-h-0 h-full" aria-label={name ? `Conversation with ${name}` : "Conversation"}>
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-sage-200">
        <button
          type="button"
          onClick={onBack}
          className="lg:hidden h-10 w-10 -ml-2 rounded-full inline-flex items-center justify-center hover:bg-sage-100"
          aria-label="Back to conversations"
        >
          <RxArrowLeft aria-hidden="true" />
        </button>
        {other && <Avatar name={`${other.firstname} ${other.lastname}`} tone="forest" size="lg" />}
        <div className="flex-1 min-w-0">
          <h2 className="font-display text-xl font-bold tracking-tight truncate">{name || " "}</h2>
          <p className="text-[13.5px] text-forest-600 truncate" aria-live="polite">
            {typing ? `${firstName} is typing…` : role === "patient" ? other?.specialization || "" : "Your patient"}
          </p>
        </div>
        {role === "doctor" && other && (
          <Link
            to={`/doctor/patients?patient=${other._id}`}
            className="hidden sm:inline-flex h-10 px-4 items-center rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
          >
            Patient record
          </Link>
        )}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4"
        data-testid="thread"
      >
        {error && (
          <p role="alert" className="text-coral-600">
            {error}
          </p>
        )}
        {!messages && !error && <p className="text-forest-600">Loading…</p>}
        {messages && hasMore && (
          <div className="flex justify-center pb-3">
            <button type="button" onClick={loadEarlier} className="h-9 px-4 rounded-full bg-sage-100 text-[13px] font-semibold hover:bg-sage-200">
              Load earlier messages
            </button>
          </div>
        )}
        {messages && messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center gap-1 py-10">
            <p className="font-semibold">No messages yet</p>
            <p className="text-[14.5px] text-forest-600 max-w-[36ch]">
              {role === "patient"
                ? `Ask ${name || "your doctor"} a question about your care. For anything urgent, call your local emergency number.`
                : `Send ${name || "your patient"} a message. They'll see it next time they open BookMyDoc.`}
            </p>
          </div>
        )}
        {messages &&
          groupByDay(messages).map((group) => (
            <div key={group.key} className="flex flex-col gap-1.5">
              <p className="self-center my-3 h-7 px-3 inline-flex items-center rounded-full bg-sage-100 text-[12.5px] font-semibold text-forest-600">
                {group.label}
              </p>
              {group.messages.map((m) => {
                const mine = m.from === role;
                return (
                  <div key={m._id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`} data-testid={mine ? "message-mine" : "message-theirs"}>
                    <div
                      className={`max-w-[85%] sm:max-w-[70%] rounded-[20px] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                        mine ? "bg-forest text-white rounded-br-[6px]" : "bg-sage-100 text-forest rounded-bl-[6px]"
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="mt-0.5 px-1 text-[12px] text-forest-400 tabular-nums">
                      {timeOf(m.createdAt)}
                      {m._id === readId ? <span data-testid="read-mark">, read</span> : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
      </div>

      <form
        className="border-t border-sage-200 p-3 sm:p-4 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Message {name}</span>
          <textarea
            ref={box}
            rows={1}
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={`Message ${firstName || ""}`.trim()}
            className="w-full max-h-40 min-h-[44px] resize-none rounded-[22px] bg-sage-50 px-4 py-2.5 text-[15px] leading-relaxed ring-1 ring-inset ring-sage-300 focus:outline focus:outline-2 focus:outline-coral"
            style={{ fieldSizing: "content" }}
          />
          {(sendError || text.length > MAX - 200) && (
            <span role={sendError ? "alert" : undefined} className={`block px-2 pt-1 text-[13px] ${sendError || text.length > MAX ? "text-coral-600" : "text-forest-600"}`}>
              {sendError || `${text.length} / ${MAX}`}
            </span>
          )}
        </label>
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="h-11 px-5 inline-flex items-center gap-2 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-50"
        >
          <RxPaperPlane aria-hidden="true" />
          Send
        </button>
      </form>
    </section>
  );
};
Thread.propTypes = {
  otherId: PropTypes.string.isRequired,
  role: PropTypes.string.isRequired,
  onBack: PropTypes.func.isRequired,
  onChanged: PropTypes.func.isRequired,
};

// Messages between a doctor and the patients they've seen (or a patient
// and their doctors): the list, and the open conversation. The open one is
// in the URL (?with=<id>) so a link can open it.
const ChatView = ({ role }) => {
  const token = useSelector((state) => state.auth.token);
  const [params, setParams] = useSearchParams();
  const selected = params.get("with") || "";
  const [conversations, setConversations] = useState(null);
  const [error, setError] = useState("");

  const loadList = useCallback(async () => {
    try {
      const { data } = await axios.get(`${url}/api/chat/conversations`, { headers: { Authorization: token } });
      setConversations(data);
      setError("");
    } catch (e) {
      setError(e?.response?.data?.error || "Couldn't load your messages.");
    }
  }, [token]);

  useEffect(() => {
    loadList();
  }, [loadList]);
  useRealtime({ "chat:message": loadList, connect: loadList });

  const select = (id) => setParams(id ? { with: id } : {});
  const known = conversations?.some((c) => c.other._id === selected);

  return (
    <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:h-[calc(100vh-180px)] lg:min-h-[520px]">
      <div className={`rounded-[28px] bg-white p-3 lg:overflow-y-auto ${selected ? "hidden lg:block" : ""}`}>
        {error && (
          <p role="alert" className="p-3 text-coral-600">
            {error}
          </p>
        )}
        {!conversations && !error && <p className="p-3 text-forest-600">Loading…</p>}
        {conversations && conversations.length === 0 && (
          <div className="p-4">
            <p className="font-semibold">No conversations yet</p>
            <p className="mt-1 text-[14.5px] text-forest-600">
              {role === "patient" ? "Book a visit, and you can message that doctor here." : "Patients appear here after their first appointment with you."}
            </p>
          </div>
        )}
        {conversations && conversations.length > 0 && (
          <ConversationList conversations={conversations} role={role} selected={selected} onSelect={select} />
        )}
      </div>
      <div className={`rounded-[28px] bg-white min-h-[70vh] lg:min-h-0 overflow-hidden ${selected ? "" : "hidden lg:block"}`}>
        {selected && (conversations === null || known) ? (
          <Thread key={selected} otherId={selected} role={role} onBack={() => select("")} onChanged={loadList} />
        ) : (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-8 gap-1">
            <p className="font-display text-2xl font-bold tracking-tight">
              {selected ? "Conversation not found" : "Choose a conversation"}
            </p>
            <p className="text-[15px] text-forest-600 max-w-[40ch]">
              {role === "patient"
                ? "Message a doctor you've booked with about your care. For anything urgent, call your local emergency number."
                : "Reply to your patients, or message one about their care."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

ChatView.propTypes = { role: PropTypes.oneOf(["patient", "doctor"]).isRequired };

export default ChatView;
