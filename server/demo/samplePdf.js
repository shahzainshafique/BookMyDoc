// Builds a small one-page PDF lab report, so demo reports have a real file
// to open. Plain PDF 1.4 with the built-in Helvetica font; no library needed.

const escapeText = (s) => String(s).replace(/[\\()]/g, (c) => `\\${c}`);

const buildLabPdf = ({ lab, title, patientName, date, rows }) => {
  const lines = [];
  const text = (x, y, size, bold, value) =>
    lines.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${x} ${y} Td (${escapeText(value)}) Tj ET`);

  text(50, 790, 18, true, lab);
  text(50, 765, 12, false, `${title}`);
  text(50, 740, 10, false, `Patient: ${patientName}`);
  text(330, 740, 10, false, `Collected: ${date}`);
  lines.push("0.6 w 50 725 m 545 725 l S");
  const cols = [50, 230, 330, 420];
  ["Test", "Result", "Unit", "Reference range"].forEach((h, i) => text(cols[i], 705, 10, true, h));
  rows.forEach((row, r) => {
    const y = 685 - r * 20;
    [row.name, `${row.value}${row.flag === "low" ? " L" : row.flag === "high" ? " H" : ""}`, row.unit, row.referenceRange]
      .forEach((v, i) => text(cols[i], y, 10, false, v));
  });
  text(50, 685 - rows.length * 20 - 30, 8, false, "Sample report for the BookMyDoc demo. Not a real patient.");

  const stream = lines.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => (pdf += `${String(o).padStart(10, "0")} 00000 n \n`));
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
};

module.exports = { buildLabPdf };
