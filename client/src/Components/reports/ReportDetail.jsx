import { useState } from "react";
import PropTypes from "prop-types";
import { RxArrowDown, RxArrowUp, RxExclamationTriangle, RxCheck } from "react-icons/rx";
import { flagCounts, reportDate, reportTitle } from "../../Helpers/reports";

const FLAG = {
  low: { label: "Low", icon: RxArrowDown, cls: "bg-coral text-white" },
  high: { label: "High", icon: RxArrowUp, cls: "bg-coral text-white" },
  abnormal: { label: "Abnormal", icon: RxExclamationTriangle, cls: "bg-coral text-white" },
  normal: { label: "Normal", icon: RxCheck, cls: "bg-sage-200 text-forest" },
  unknown: { label: "No range", icon: null, cls: "bg-white text-forest-400 ring-1 ring-inset ring-sage-300" },
};

const FlagPill = ({ flag }) => {
  const f = FLAG[flag] || FLAG.unknown;
  const Icon = f.icon;
  return (
    <span className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[12.5px] font-semibold ${f.cls}`}>
      {Icon && <Icon aria-hidden="true" className="h-3.5 w-3.5" />}
      {f.label}
    </span>
  );
};
FlagPill.propTypes = { flag: PropTypes.string };

const ValuesTable = ({ values }) => (
  <div className="overflow-x-auto -mx-1">
    <table className="w-full text-left text-[14.5px]">
      <caption className="sr-only">Results</caption>
      <thead>
        <tr className="text-[12.5px] text-forest-400">
          <th scope="col" className="font-medium px-1 pb-2">Test</th>
          <th scope="col" className="font-medium px-1 pb-2">Result</th>
          <th scope="col" className="font-medium px-1 pb-2">Range</th>
          <th scope="col" className="font-medium px-1 pb-2 text-right">Flag</th>
        </tr>
      </thead>
      <tbody>
        {values.map((v, i) => (
          <tr key={`${v.name}-${i}`} className="border-t border-sage-200">
            <th scope="row" className="font-medium px-1 py-2.5">{v.name}</th>
            <td className="px-1 py-2.5 whitespace-nowrap">
              <span className="font-semibold">{v.value}</span> <span className="text-forest-400">{v.unit}</span>
            </td>
            <td className="px-1 py-2.5 text-forest-600 whitespace-nowrap">{v.referenceRange || "Not given"}</td>
            <td className="px-1 py-2.5 text-right">
              <FlagPill flag={v.flag} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
ValuesTable.propTypes = { values: PropTypes.arrayOf(PropTypes.object).isRequired };

const Note = () => (
  <p className="text-[13px] text-forest-600 bg-sage-50 rounded-2xl px-4 py-3">
    Written by AI from the uploaded report. It can make mistakes and isn&apos;t medical advice. Check anything that
    matters with a doctor.
  </p>
);

const NOT_READY = {
  processing: { title: "Reading your report…", body: "This usually takes under a minute. You can leave this page; the summary will be here when you come back." },
  failed: { title: "Couldn't read this report", retry: "Try again" },
  limited: { title: "Today's AI limit is reached", retry: "Try again" },
  unavailable: { title: "No AI summary", retry: "Try again" },
};

// One report: summary, results and the original file. The patient sees the
// plain-language summary first; the doctor the clinical one.
const ReportDetail = ({ report, role, onRetry, onDelete, onOpen, canDelete }) => {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { summary } = report;
  const counts = flagCounts(summary?.values);

  const act = async (fn) => {
    setBusy(true);
    setProblem("");
    const res = await fn();
    setBusy(false);
    if (res?.error) setProblem(res.error);
  };

  const uploader =
    report.uploadedBy === "doctor"
      ? role === "doctor" ? "Added by a doctor" : "Added by your doctor"
      : role === "patient" ? "Added by you" : "Added by the patient";

  return (
    <article className="rounded-[28px] bg-white p-5 sm:p-7 flex flex-col gap-5" aria-labelledby="report-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="report-title" className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.03em] leading-tight">
            {reportTitle(report)}
          </h2>
          <p className="mt-1 text-[14px] text-forest-600">
            {role === "doctor" && report.patient ? `${report.patient.firstname} ${report.patient.lastname}, ` : ""}
            {reportDate(report.createdAt)}. {uploader}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => act(() => onOpen(report))}
          className="h-10 px-4 rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
        >
          Open the original
        </button>
      </header>

      {problem && <p role="alert" className="text-sm text-coral-600">{problem}</p>}

      {report.status !== "ready" ? (
        <div className={`rounded-[22px] p-5 ${report.status === "processing" ? "bg-sage-50" : "bg-coral-100"}`} role="status">
          <p className="font-semibold">{NOT_READY[report.status].title}</p>
          <p className="mt-1 text-[14.5px] text-forest-600">{report.error || NOT_READY[report.status].body}</p>
          {NOT_READY[report.status].retry && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => onRetry(report._id))}
              className="mt-4 h-10 px-5 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:opacity-50"
            >
              {NOT_READY[report.status].retry}
            </button>
          )}
        </div>
      ) : (
        <>
          {summary.isLabReport !== false && counts.total > 0 && (
            <p className="text-[15px]">
              <span className="font-semibold">{counts.outOfRange ? `${counts.outOfRange} of ${counts.total} results out of range` : `All ${counts.total} results in range`}</span>
            </p>
          )}
          {role === "doctor" ? (
            <>
              <section aria-labelledby="clinical-heading" className="rounded-[22px] bg-forest text-white p-5">
                <h3 id="clinical-heading" className="text-[13px] font-semibold text-forest-200">Clinical summary</h3>
                <p className="mt-1.5 text-[15.5px] leading-relaxed">{summary.clinicalSummary}</p>
              </section>
              <details className="rounded-[22px] bg-sage-50 px-5 py-3.5">
                <summary className="cursor-pointer text-sm font-semibold">What the patient sees</summary>
                <p className="mt-2 text-[14.5px] text-forest-600 leading-relaxed">{summary.patientSummary}</p>
              </details>
            </>
          ) : (
            <section aria-labelledby="plain-heading" className="rounded-[22px] bg-coral text-white p-5">
              <h3 id="plain-heading" className="text-[13px] font-semibold text-white/85">What this means</h3>
              <p className="mt-1.5 text-[16px] leading-relaxed">{summary.patientSummary}</p>
            </section>
          )}
          {summary.values?.length > 0 && <ValuesTable values={summary.values} />}
          <Note />
        </>
      )}

      {canDelete && (
        <div className="flex justify-end">
          {confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Delete this report and its file?</span>
              <button type="button" onClick={() => setConfirming(false)} className="h-9 px-4 rounded-full bg-sage-100 text-sm font-semibold">
                Keep it
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(() => onDelete(report._id))}
                className="h-9 px-4 rounded-full bg-coral text-white text-sm font-semibold disabled:opacity-50"
              >
                Delete report
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="text-sm font-semibold text-forest-400 hover:text-forest underline underline-offset-4">
              Delete report
            </button>
          )}
        </div>
      )}
    </article>
  );
};

ReportDetail.propTypes = {
  report: PropTypes.object.isRequired,
  role: PropTypes.oneOf(["patient", "doctor"]).isRequired,
  onRetry: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
  onOpen: PropTypes.func.isRequired,
  canDelete: PropTypes.bool,
};

export default ReportDetail;
