const z = require("zod/v4");
const { betaZodOutputFormat } = require("@anthropic-ai/sdk/helpers/beta/zod");

const MODEL = "claude-opus-5-6";

const LabSummary = z.object({
  isLabReport: z.boolean().describe("false when the file is not a lab or test report"),
  title: z.string().describe("Short name of the test or panel, e.g. 'Complete blood count'"),
  patientSummary: z
    .string()
    .describe("For the patient: plain language, 3-6 sentences, no jargon, what stands out and what to ask the doctor"),
  clinicalSummary: z
    .string()
    .describe("For the doctor: concise clinical summary of notable findings, with values"),
  values: z
    .array(
      z.object({
        name: z.string(),
        value: z.string(),
        unit: z.string().describe("Empty string when none is given"),
        referenceRange: z.string().describe("As printed on the report; empty string when none is given"),
        flag: z.enum(["low", "normal", "high", "abnormal", "unknown"]),
      })
    )
    .describe("Every measured value in the report, in the order printed"),
});

const SYSTEM = `You read medical lab reports (PDFs or photos) for a doctor-booking app.
Extract every measured value exactly as printed, with its unit and reference range. Flag a value low, high or normal only by the reference range printed on the report; use "abnormal" for a non-numeric result the report itself marks as abnormal, and "unknown" when there is no range to compare with. Never invent values or ranges.
Write two summaries. The patient summary is read by the patient: plain words, calm and factual, mention what is out of range and suggest discussing it with their doctor; no diagnosis and no treatment advice. The clinical summary is read by the treating doctor: brief, specific, with values.
If the file is not a lab or test report, set isLabReport to false, leave values empty, and say in both summaries what the file appears to be.`;

const FAILED = "Couldn't summarise this report. Try again in a moment.";

let defaultClient = null;
const getClient = () => {
  if (!defaultClient) {
    const { default: Anthropic } = require("@anthropic-ai/sdk");
    defaultClient = new Anthropic();
  }
  return defaultClient;
};

const fileBlock = (buffer, contentType) => {
  const data = buffer.toString("base64");
  return contentType === "application/pdf"
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
    : { type: "image", source: { type: "base64", media_type: contentType, data } };
};

// Reads one lab report with Claude. Returns { status: "ready", summary } or
// { status: "failed", error } with a message for the user. API errors
// (network, rate limits, outages) are thrown for the caller to log.
const summarizeLabReport = async ({ buffer, contentType }, { client = getClient() } = {}) => {
  const request = {
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: betaZodOutputFormat(LabSummary) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [fileBlock(buffer, contentType), { type: "text", text: "Summarise this lab report." }],
      },
    ],
  };

  // Output that doesn't match the schema is discarded; one more try often works.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response;
    try {
      response = await client.beta.messages.parse(request);
    } catch (error) {
      if (error instanceof SyntaxError) continue;
      throw error;
    }
    if (response.stop_reason === "refusal") {
      return { status: "failed", error: "The AI declined to read this file." };
    }
    if (response.stop_reason === "schema_enforcement_failed") continue;
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      return { status: "failed", error: FAILED };
    }
    return { status: "ready", summary: response.parsed_output };
  }
  return { status: "failed", error: FAILED };
};

const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

module.exports = { summarizeLabReport, aiConfigured, MODEL, FAILED };
