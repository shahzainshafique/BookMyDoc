import { useId, useRef, useState } from "react";
import PropTypes from "prop-types";
import { RxUpload } from "react-icons/rx";
import { uploadProblem } from "../../Helpers/reports";

// A drop area and file button for one lab report. Calls onFile(file) with a
// file that has passed the type and size checks.
const ReportUpload = ({ onFile, disabled, hint }) => {
  const inputId = useId();
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const take = async (file) => {
    if (!file) return;
    const issue = uploadProblem(file);
    setProblem(issue || "");
    if (issue) return;
    setBusy(true);
    const res = await onFile(file);
    setBusy(false);
    if (res?.error) setProblem(res.error);
  };

  const off = disabled || busy;

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!off) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!off) take(e.dataTransfer.files[0]);
        }}
        className={`rounded-[22px] border-2 border-dashed px-5 py-6 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors ${
          dragging ? "border-coral bg-coral-100" : "border-sage-300 bg-sage-50"
        }`}
      >
        <span aria-hidden="true" className="h-12 w-12 flex-none rounded-2xl bg-white flex items-center justify-center text-forest">
          <RxUpload className="h-5 w-5" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-semibold">{busy ? "Uploading…" : "Add a lab report"}</p>
          <p className="text-[13.5px] text-forest-600">{hint || "PDF or a photo (JPEG, PNG), up to 5 MB. Drop it here or choose a file."}</p>
        </div>
        <label
          htmlFor={inputId}
          className={`h-11 px-5 inline-flex items-center justify-center rounded-full bg-forest text-white text-sm font-semibold whitespace-nowrap focus-within:outline focus-within:outline-2 focus-within:outline-coral ${
            off ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-forest-800"
          }`}
        >
          Choose file
          <input
            ref={input}
            id={inputId}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="sr-only"
            disabled={off}
            data-testid="report-file"
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.value = "";
              take(file);
            }}
          />
        </label>
      </div>
      {problem && (
        <p role="alert" className="mt-2 text-sm text-coral-600">
          {problem}
        </p>
      )}
    </div>
  );
};

ReportUpload.propTypes = {
  onFile: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
  hint: PropTypes.string,
};

export default ReportUpload;
