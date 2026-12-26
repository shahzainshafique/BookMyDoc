const { summarizeLabReport, MODEL } = require("../lib/labReportAi");

const SUMMARY = {
  isLabReport: true,
  title: "Lipid panel",
  patientSummary: "Your cholesterol is a bit high.",
  clinicalSummary: "LDL 4.2 mmol/L, above target.",
  values: [{ name: "LDL", value: "4.2", unit: "mmol/L", referenceRange: "<3.0", flag: "high" }],
};

const fakeClient = (...replies) => {
  const parse = jest.fn();
  replies.forEach((r) => (r instanceof Error ? parse.mockRejectedValueOnce(r) : parse.mockResolvedValueOnce(r)));
  return { client: { beta: { messages: { parse } } }, parse };
};
const ok = { stop_reason: "end_turn", parsed_output: SUMMARY };

test("sends a PDF as a document block to the default model, with fallbacks on", async () => {
  const { client, parse } = fakeClient(ok);
  const result = await summarizeLabReport({ buffer: Buffer.from("%PDF"), contentType: "application/pdf" }, { client });
  expect(result).toEqual({ status: "ready", summary: SUMMARY });
  const req = parse.mock.calls[0][0];
  expect(MODEL).toBe("claude-opus-5-6");
  expect(req).toMatchObject({
    model: "claude-opus-5-6",
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: { type: "json_schema" } },
  });
  const [doc, text] = req.messages[0].content;
  expect(doc).toEqual({ type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from("%PDF").toString("base64") } });
  expect(text.type).toBe("text");
});

test("sends a photo as an image block", async () => {
  const { client, parse } = fakeClient(ok);
  await summarizeLabReport({ buffer: Buffer.from("png"), contentType: "image/png" }, { client });
  expect(parse.mock.calls[0][0].messages[0].content[0]).toMatchObject({ type: "image", source: { media_type: "image/png" } });
});

test("a refusal is a failure with a plain message", async () => {
  const { client } = fakeClient({ stop_reason: "refusal", parsed_output: null });
  expect(await summarizeLabReport({ buffer: Buffer.from("x"), contentType: "image/jpeg" }, { client })).toEqual({
    status: "failed",
    error: "The AI declined to read this file.",
  });
});

test("output that misses the schema is tried once more", async () => {
  const { client, parse } = fakeClient({ stop_reason: "schema_enforcement_failed", parsed_output: null }, ok);
  expect((await summarizeLabReport({ buffer: Buffer.from("x"), contentType: "image/jpeg" }, { client })).status).toBe("ready");
  expect(parse).toHaveBeenCalledTimes(2);
});

test("unparseable output twice is a failure", async () => {
  const { client } = fakeClient(new SyntaxError("Unexpected end of JSON"), new SyntaxError("Unexpected end of JSON"));
  expect(await summarizeLabReport({ buffer: Buffer.from("x"), contentType: "image/jpeg" }, { client })).toEqual({
    status: "failed",
    error: "Couldn't summarise this report. Try again in a moment.",
  });
});

test("a cut-off reply is a failure", async () => {
  const { client } = fakeClient({ stop_reason: "max_tokens", parsed_output: null });
  expect((await summarizeLabReport({ buffer: Buffer.from("x"), contentType: "image/jpeg" }, { client })).status).toBe("failed");
});

test("API errors are passed up for the caller to log", async () => {
  const { client } = fakeClient(Object.assign(new Error("overloaded"), { status: 529 }));
  await expect(summarizeLabReport({ buffer: Buffer.from("x"), contentType: "image/jpeg" }, { client })).rejects.toThrow("overloaded");
});
