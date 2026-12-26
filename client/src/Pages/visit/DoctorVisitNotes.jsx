import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Link, useParams } from "react-router-dom";
import DoctorShell from "../../Components/dashboard/doctor/workspace/DoctorShell";
import useVisitNotes from "../../Hooks/useVisitNotes";
import { MAX_PART, NOTE_PARTS, PATIENT_PART, emptyNotes, notesChanged, visitDayLabel } from "../../Helpers/visitNotes";

const field =
  "w-full rounded-[16px] bg-white px-4 py-3 text-[15px] leading-relaxed ring-1 ring-inset ring-sage-300 focus:outline focus:outline-2 focus:outline-coral";

const Part = ({ part, value, onChange, hint }) => (
  <label className="flex flex-col gap-1.5">
    <span className="text-[14px] font-semibold">{part.label}</span>
    {hint && <span className="text-[13px] text-forest-600 -mt-1">{hint}</span>}
    <textarea
      rows={part.rows}
      maxLength={MAX_PART}
      value={value}
      onChange={(e) => onChange(part.key, e.target.value)}
      className={field}
    />
  </label>
);

Part.propTypes = {
  part: PropTypes.shape({ key: PropTypes.string, label: PropTypes.string, rows: PropTypes.number }).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  hint: PropTypes.string,
};

// The doctor's write-up of one visit: the transcript beside the notes, an
// AI draft from the transcript, and sharing the patient's part.
const DoctorVisitNotes = () => {
  const { appointmentId } = useParams();
  const notes = useVisitNotes(appointmentId);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ tone: "", text: "" });

  const data = notes.data;
  useEffect(() => {
    if (data && form === null) setForm({ ...emptyNotes(), ...(data.notes || {}) });
  }, [data, form]);

  const dirty = form && notesChanged(data?.notes, form);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const run = async (kind, fn, done) => {
    setBusy(kind);
    setMessage({ tone: "", text: "" });
    try {
      const answer = await fn();
      if (answer?.notes) setForm({ ...emptyNotes(), ...answer.notes });
      setMessage({ tone: "ok", text: done });
    } catch (e) {
      setMessage({ tone: "error", text: e.message });
    } finally {
      setBusy("");
    }
  };

  const draft = () => {
    if (dirty && !window.confirm("Replace what you've written with an AI draft?")) return;
    run("draft", notes.draft, "Drafted from the transcript. Check every part before sharing.");
  };

  const visit = data?.visit;
  const transcript = data?.transcript || [];
  const shared = data?.status === "shared";

  return (
    <DoctorShell>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Visit notes</h1>
          {visit && (
            <p className="mt-2 text-[15px] text-forest-600">
              {visit.patientName}, {visitDayLabel(visit.date)}
              {visit.time ? ` at ${visit.time}` : ""}
            </p>
          )}
        </div>
        {visit?.patientId && (
          <Link
            to={`/doctor/patients?patient=${visit.patientId}`}
            className="h-10 px-4 inline-flex items-center rounded-full bg-white text-sm font-semibold hover:bg-sage-100"
          >
            Patient record
          </Link>
        )}
      </header>

      {notes.error && !data && (
        <div role="alert" className="mt-8 rounded-[22px] bg-coral-100 p-5">
          {notes.error}
        </div>
      )}
      {!data && !notes.error && <p className="mt-8 text-forest-600">Loading…</p>}

      {data && form && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-start">
          <section aria-labelledby="transcript-h" className="rounded-[28px] bg-white p-5 sm:p-6 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <h2 id="transcript-h" className="font-display text-2xl font-bold tracking-tight">
                Transcript
              </h2>
              {transcript.length > 0 && <span className="text-[13px] text-forest-600">{transcript.length} lines</span>}
            </div>
            {transcript.length === 0 ? (
              <p className="mt-3 text-[15px] text-forest-600">
                No transcript for this visit. Turn on Take notes during a video visit to get one, or write the notes yourself.
              </p>
            ) : (
              <ol className="mt-4 flex flex-col gap-3 overflow-y-auto pr-1" data-testid="transcript">
                {transcript.map((line, i) => (
                  <li key={i} className="flex gap-3">
                    <span
                      className={`flex-none mt-0.5 h-6 px-2 inline-flex items-center rounded-full text-[12px] font-semibold ${
                        line.speaker === "doctor" ? "bg-forest text-white" : "bg-coral-100 text-forest"
                      }`}
                    >
                      {line.speaker === "doctor" ? "You" : visit?.patientName?.split(" ")[0] || "Patient"}
                    </span>
                    <p className="text-[15px] leading-relaxed">{line.text}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-labelledby="notes-h" className="rounded-[28px] bg-sage-50 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="notes-h" className="font-display text-2xl font-bold tracking-tight">
                Notes
              </h2>
              <span className="text-[13px] text-forest-600" data-testid="notes-status">
                {shared ? "Shared with the patient" : data.status === "draft" ? "Draft, not shared" : "Not written yet"}
                {data.draftedBy === "ai" ? ", drafted by AI" : ""}
              </span>
            </div>
            {transcript.length > 0 && (
              <button
                type="button"
                onClick={draft}
                disabled={Boolean(busy)}
                className="mt-4 h-11 px-5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:opacity-60"
              >
                {busy === "draft" ? "Drafting from the transcript…" : data.notes ? "Draft again with AI" : "Draft with AI"}
              </button>
            )}

            <form
              className="mt-5 flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                run("save", () => notes.save(form, false), "Saved.");
              }}
            >
              {NOTE_PARTS.map((part) => (
                <Part key={part.key} part={part} value={form[part.key]} onChange={(k, v) => setForm((f) => ({ ...f, [k]: v }))} />
              ))}
              <div className="mt-2 rounded-[22px] bg-white p-4">
                <Part
                  part={PATIENT_PART}
                  value={form.patientSummary}
                  onChange={(k, v) => setForm((f) => ({ ...f, [k]: v }))}
                  hint="Shared with the patient, with the plan and follow-up. Plain words."
                />
              </div>

              {message.text && (
                <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-coral-600" : "text-forest-600"}>
                  {message.text}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => run("share", () => notes.save(form, true), "Shared with the patient.")}
                  className="h-11 px-5 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-60"
                >
                  {shared ? "Save and update the patient's copy" : "Save and share with patient"}
                </button>
                <button
                  type="submit"
                  disabled={Boolean(busy)}
                  className="h-11 px-5 rounded-full bg-white text-sm font-semibold hover:bg-sage-100 disabled:opacity-60"
                >
                  {shared ? "Save" : "Save draft"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </DoctorShell>
  );
};

export default DoctorVisitNotes;
