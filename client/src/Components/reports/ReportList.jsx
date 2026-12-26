import PropTypes from "prop-types";
import { RxFileText } from "react-icons/rx";
import { flagCounts, reportDate, reportTitle } from "../../Helpers/reports";

const STATUS = {
  processing: { label: "Reading…", cls: "bg-sage-200 text-forest-600" },
  failed: { label: "Couldn't read", cls: "bg-coral-100 text-coral-600" },
  limited: { label: "Waiting", cls: "bg-sage-200 text-forest-600" },
  unavailable: { label: "No summary", cls: "bg-sage-200 text-forest-600" },
};

const Badge = ({ report }) => {
  if (report.status !== "ready") {
    const s = STATUS[report.status];
    return <span className={`h-6 px-2.5 rounded-full text-[12px] font-semibold inline-flex items-center ${s.cls}`}>{s.label}</span>;
  }
  if (report.summary?.isLabReport === false) {
    return <span className="h-6 px-2.5 rounded-full text-[12px] font-semibold inline-flex items-center bg-sage-200 text-forest-600">Not a lab report</span>;
  }
  const { outOfRange } = flagCounts(report.summary?.values);
  return outOfRange ? (
    <span className="h-6 px-2.5 rounded-full text-[12px] font-semibold inline-flex items-center bg-coral text-white">
      {outOfRange} out of range
    </span>
  ) : (
    <span className="h-6 px-2.5 rounded-full text-[12px] font-semibold inline-flex items-center bg-sage-200 text-forest">All in range</span>
  );
};

Badge.propTypes = { report: PropTypes.object.isRequired };

// The list of reports, newest first. One can be selected.
const ReportList = ({ reports, selectedId, onSelect, showPatient }) => (
  <ul className="flex flex-col gap-2" aria-label="Lab reports">
    {reports.map((r) => {
      const active = r._id === selectedId;
      return (
        <li key={r._id}>
          <button
            type="button"
            onClick={() => onSelect(r._id)}
            aria-current={active ? "true" : undefined}
            className={`w-full text-left rounded-[20px] px-4 py-3.5 flex items-start gap-3 transition-colors ${
              active ? "bg-forest text-white" : "bg-white hover:bg-sage-50"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-10 w-10 flex-none rounded-xl flex items-center justify-center ${active ? "bg-forest-800" : "bg-sage-100"}`}
            >
              <RxFileText className="h-[18px] w-[18px]" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold leading-snug">{reportTitle(r)}</span>
              <span className={`block text-[13px] truncate ${active ? "text-forest-200" : "text-forest-400"}`}>
                {showPatient && r.patient ? `${r.patient.firstname} ${r.patient.lastname}, ` : ""}
                {reportDate(r.createdAt)}
              </span>
              <span className="mt-2 flex">
                <Badge report={r} />
              </span>
            </span>
          </button>
        </li>
      );
    })}
  </ul>
);

ReportList.propTypes = {
  reports: PropTypes.arrayOf(PropTypes.object).isRequired,
  selectedId: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
  showPatient: PropTypes.bool,
};

export default ReportList;
