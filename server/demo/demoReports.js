// Lab reports for the demo, with summaries written in advance, so visitors
// see the feature without an AI call.

const CBC = {
  lab: "Northside Clinical Laboratory",
  title: "Complete blood count",
  values: [
    { name: "Haemoglobin", value: "11.4", unit: "g/dL", referenceRange: "12.0-15.5", flag: "low" },
    { name: "Haematocrit", value: "35.1", unit: "%", referenceRange: "36-46", flag: "low" },
    { name: "MCV", value: "78", unit: "fL", referenceRange: "80-100", flag: "low" },
    { name: "White cell count", value: "6.8", unit: "10^9/L", referenceRange: "4.0-11.0", flag: "normal" },
    { name: "Platelets", value: "262", unit: "10^9/L", referenceRange: "150-400", flag: "normal" },
    { name: "Ferritin", value: "9", unit: "ng/mL", referenceRange: "15-150", flag: "low" },
  ],
  patientSummary:
    "Your white blood cells and platelets are normal. Your haemoglobin, the part of the blood that carries oxygen, is a little low, and so is your iron store (ferritin). Together these often point to low iron, which can cause tiredness. It's worth going over these results with your doctor, who can tell you whether you need more tests or treatment.",
  clinicalSummary:
    "Mild microcytic anaemia: Hb 11.4 g/dL, Hct 35.1%, MCV 78 fL. Ferritin 9 ng/mL, consistent with iron deficiency. WCC 6.8 and platelets 262 within range. Consider source of iron loss and replacement.",
};

const LIPIDS = {
  lab: "Northside Clinical Laboratory",
  title: "Lipid panel (fasting)",
  values: [
    { name: "Total cholesterol", value: "6.1", unit: "mmol/L", referenceRange: "<5.0", flag: "high" },
    { name: "LDL cholesterol", value: "4.0", unit: "mmol/L", referenceRange: "<3.0", flag: "high" },
    { name: "HDL cholesterol", value: "1.3", unit: "mmol/L", referenceRange: ">1.0", flag: "normal" },
    { name: "Triglycerides", value: "1.6", unit: "mmol/L", referenceRange: "<1.7", flag: "normal" },
  ],
  patientSummary:
    "Your total cholesterol and LDL ('bad') cholesterol are above the recommended levels. Your HDL ('good') cholesterol and triglycerides are in range. Diet, activity and sometimes medicine can bring LDL down; your doctor can talk you through what makes sense for you.",
  clinicalSummary:
    "Raised TC 6.1 and LDL-C 4.0 mmol/L; HDL-C 1.3 and TG 1.6 within range. Assess overall cardiovascular risk before deciding on statin therapy; lifestyle advice in the meantime.",
};

const THYROID = {
  lab: "Northside Clinical Laboratory",
  title: "Thyroid function",
  values: [
    { name: "TSH", value: "2.1", unit: "mIU/L", referenceRange: "0.4-4.0", flag: "normal" },
    { name: "Free T4", value: "15.2", unit: "pmol/L", referenceRange: "12-22", flag: "normal" },
  ],
  patientSummary:
    "Both thyroid results are in the normal range, so your thyroid appears to be working normally.",
  clinicalSummary: "TSH 2.1 mIU/L and fT4 15.2 pmol/L, both within range. Euthyroid.",
};

// [report, which patient (index into the demo patients), uploaded by, days ago]
const DEMO_REPORTS = [
  [CBC, 0, "patient", 14],
  [LIPIDS, 0, "doctor", 40],
  [THYROID, 1, "patient", 6],
];

module.exports = { DEMO_REPORTS };
