const LabReport = require("../models/LabReport.model");
const labAi = require("./labReportAi");
const { takeAiQuota } = require("./aiQuota");
const { readFileBuffer } = require("../config/fileStore");

// Summaries still being made, so tests can wait for them.
const inFlight = new Set();

const run = async (reportId, { accountId, ip }) => {
  const report = await LabReport.findById(reportId);
  if (!report) return;
  const finish = (changes) => LabReport.updateOne({ _id: reportId }, { $set: changes });

  if (!labAi.aiConfigured()) {
    return finish({ status: "unavailable", error: "AI summaries aren't switched on for this server." });
  }
  const limited = await takeAiQuota({ accountId, ip });
  if (limited) return finish({ status: "limited", error: limited });

  const buffer = await readFileBuffer(report.fileId);
  if (!buffer) return finish({ status: "failed", error: "The uploaded file is missing. Upload it again." });

  const result = await labAi.summarizeLabReport({ buffer, contentType: report.contentType });
  if (result.status === "ready") return finish({ status: "ready", summary: result.summary, error: null });
  return finish({ status: "failed", error: result.error });
};

// Summarises a report in the background. Never throws: any problem ends up
// on the report as status "failed" with a message for the user.
const startSummary = (reportId, who) => {
  const job = run(reportId, who)
    .catch(async (error) => {
      console.error("Lab report summary failed:", error.message);
      await LabReport.updateOne({ _id: reportId }, { $set: { status: "failed", error: labAi.FAILED } }).catch(() => {});
    })
    .finally(() => inFlight.delete(job));
  inFlight.add(job);
  return job;
};

const settled = async () => {
  while (inFlight.size) await Promise.all([...inFlight]);
};

module.exports = { startSummary, settled };
