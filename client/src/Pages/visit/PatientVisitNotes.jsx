import PropTypes from "prop-types";
import { Link, useParams } from "react-router-dom";
import PatientShell from "../../Components/dashboard/patient/workspace/PatientShell";
import useVisitNotes from "../../Hooks/useVisitNotes";
import { visitDayLabel } from "../../Helpers/visitNotes";

const Section = ({ title, text }) =>
  text ? (
    <section>
      <h2 className="font-display text-xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1.5 text-[16px] leading-relaxed whitespace-pre-line">{text}</p>
    </section>
  ) : null;

Section.propTypes = { title: PropTypes.string.isRequired, text: PropTypes.string };

// The part of a visit's notes the doctor shared with the patient.
const PatientVisitNotes = () => {
  const { appointmentId } = useParams();
  const { data, error } = useVisitNotes(appointmentId);
  const visit = data?.visit;
  const notes = data?.notes;

  return (
    <PatientShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Visit notes</h1>
        {visit && (
          <p className="mt-2 text-[15px] text-forest-600">
            {visit.doctorName}, {visitDayLabel(visit.date)}
          </p>
        )}
      </header>

      <div className="mt-8 max-w-[680px]">
        {error && !data && (
          <div role="alert" className="rounded-[22px] bg-coral-100 p-5">
            {error}
          </div>
        )}
        {!data && !error && <p className="text-forest-600">Loading…</p>}
        {data && !notes && (
          <div className="rounded-[22px] bg-white p-6">
            <p className="font-semibold">No notes shared yet</p>
            <p className="mt-1 text-[15px] text-forest-600">Your doctor hasn&apos;t shared notes from this visit. They&apos;ll show up here when they do.</p>
          </div>
        )}
        {notes && (
          <article className="rounded-[28px] bg-white p-6 sm:p-8 flex flex-col gap-6" data-testid="shared-notes">
            <Section title="What we talked about" text={notes.patientSummary} />
            <Section title="Your doctor's plan" text={notes.plan} />
            <Section title="Follow-up" text={notes.followUp} />
            <p className="text-[13px] text-forest-600">
              Written by {visit?.doctorName || "your doctor"} after your visit. If something here doesn&apos;t match what you discussed, ask
              at your next visit.
            </p>
          </article>
        )}
        <Link to="/patient/timeline" className="mt-6 inline-block text-[14px] font-semibold underline underline-offset-4">
          Back to My health
        </Link>
      </div>
    </PatientShell>
  );
};

export default PatientVisitNotes;
