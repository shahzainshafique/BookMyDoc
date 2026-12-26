import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import ReportUpload from "../../../Components/reports/ReportUpload";
import ReportList from "../../../Components/reports/ReportList";
import ReportDetail from "../../../Components/reports/ReportDetail";
import useReports from "../../../Hooks/useReports";

// The patient's lab reports: upload one, see each with an AI summary in
// plain language and its results flagged against the printed ranges.
const LabReports = () => {
  const { reports, loadError, reload, upload, retry, remove, openOriginal } = useReports();
  const [params] = useSearchParams();
  const [selectedId, setSelectedId] = useState(params.get("report"));

  // Keep a report selected: the newest one unless the patient picked another.
  useEffect(() => {
    if (!reports) return;
    if (!reports.length) return setSelectedId(null);
    if (!reports.some((r) => r._id === selectedId)) setSelectedId(reports[0]._id);
  }, [reports, selectedId]);

  const selected = reports?.find((r) => r._id === selectedId);

  const onFile = async (file) => {
    const res = await upload(file);
    if (!res.error) setSelectedId(res._id);
    return res;
  };

  return (
    <PatientShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Lab reports</h1>
        <p className="mt-2 text-[15px] text-forest-600 max-w-[60ch]">
          Upload a blood test or any lab result. You get a plain-language summary, and every value is checked against
          the range printed on the report. Doctors you&apos;ve booked with can see your reports too.
        </p>
      </header>

      <div className="mt-6">
        <ReportUpload onFile={onFile} />
      </div>

      {loadError && !reports && (
        <div role="alert" className="mt-6 rounded-[22px] bg-coral-100 p-5 flex flex-wrap items-center justify-between gap-3">
          <p>Couldn&apos;t load your reports.</p>
          <button type="button" onClick={reload} className="h-10 px-5 rounded-full bg-forest text-white text-sm font-semibold">
            Try again
          </button>
        </div>
      )}

      {reports && reports.length === 0 && (
        <p className="mt-8 text-[15px] text-forest-600">No reports yet. Your first upload will appear here.</p>
      )}

      {reports && reports.length > 0 && (
        <div className="mt-6 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)] items-start">
          <ReportList reports={reports} selectedId={selectedId} onSelect={setSelectedId} />
          {selected && (
            <ReportDetail
              report={selected}
              role="patient"
              onRetry={retry}
              onDelete={remove}
              onOpen={openOriginal}
              canDelete
            />
          )}
        </div>
      )}
    </PatientShell>
  );
};

export default LabReports;
