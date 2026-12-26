import { useState } from "react";
import PropTypes from "prop-types";
import { useLocalParticipant } from "@livekit/components-react";
import useVisitNotes from "../../Hooks/useVisitNotes";
import useSpeechTranscriber from "../../Hooks/useSpeechTranscriber";

const pill = "h-10 px-4 inline-flex items-center gap-2 rounded-full text-sm font-semibold";

// Taking notes during a video visit. The doctor asks; nothing is transcribed
// until the patient agrees. Each side's browser then turns its own speech
// into text (only while that person's microphone is on) and sends the lines
// to the server. Either side can stop at any time.
const CallNotes = ({ appointmentId, role, otherName }) => {
  const notes = useVisitNotes(appointmentId, { pollMs: 3000 });
  const { isMicrophoneEnabled } = useLocalParticipant();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [lines, setLines] = useState(0);

  const state = notes.data?.state;
  const active = Boolean(state?.active);
  const speech = useSpeechTranscriber(active && isMicrophoneEnabled, (text) => {
    notes.addLine(text).then(() => setLines((n) => n + 1)).catch(() => {});
  });

  const act = async (fn) => {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!state) return null;

  const status = (() => {
    if (active) {
      return (
        <div className="flex flex-wrap items-center gap-2" data-testid="notes-on">
          <span className={`${pill} bg-coral text-white`}>
            <span className="h-2 w-2 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />
            Taking notes
          </span>
          <span className="text-[13px] text-forest-200" aria-live="polite">
            {!speech.supported
              ? "This browser can't transcribe, so only the other side is written down."
              : speech.problem || (!isMicrophoneEnabled ? "Your microphone is off, so nothing of yours is written down." : lines ? `${lines} of your lines written down` : "Listening")}
          </span>
          <button type="button" disabled={busy} onClick={() => act(notes.stop)} className={`${pill} bg-forest-800 hover:bg-forest-600`}>
            Stop notes
          </button>
        </div>
      );
    }
    if (role === "doctor") {
      if (state.requested) {
        return (
          <div className="flex flex-wrap items-center gap-2" data-testid="notes-waiting">
            <span className="text-[14px] text-forest-200">Waiting for {otherName} to agree to notes…</span>
            <button type="button" disabled={busy} onClick={() => act(notes.stop)} className={`${pill} bg-forest-800 hover:bg-forest-600`}>
              Cancel
            </button>
          </div>
        );
      }
      return (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => act(notes.request)} className={`${pill} bg-white text-forest hover:bg-sage-100`}>
            Take notes
          </button>
          {notes.data.declined && <span className="text-[13px] text-forest-200">{otherName} said no to notes.</span>}
        </div>
      );
    }
    if (state.requested) {
      return (
        <div role="dialog" aria-labelledby="notes-ask" className="w-full rounded-[22px] bg-white text-forest p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3" data-testid="notes-ask">
          <div className="flex-1">
            <p id="notes-ask" className="font-semibold">{otherName} would like to take notes from this call.</p>
            <p className="text-[14px] text-forest-600">
              What you both say is turned into text in your browsers; no audio is recorded. Your doctor uses it to write your visit notes.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => act(() => notes.consent(true))} className={`${pill} bg-coral text-white hover:bg-coral-600`}>
              Allow notes
            </button>
            <button type="button" disabled={busy} onClick={() => act(() => notes.consent(false))} className={`${pill} bg-sage-100 hover:bg-sage-200`}>
              No thanks
            </button>
          </div>
        </div>
      );
    }
    return null;
  })();

  if (!status && !message) return null;
  return (
    <div className="flex flex-col gap-2">
      {status}
      {message && (
        <p role="alert" className="text-[14px] text-coral-300">
          {message}
        </p>
      )}
    </div>
  );
};

CallNotes.propTypes = {
  appointmentId: PropTypes.string.isRequired,
  role: PropTypes.oneOf(["patient", "doctor"]).isRequired,
  otherName: PropTypes.string.isRequired,
};

export default CallNotes;
