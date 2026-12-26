const Doctor = require("../models/Doctors.model");
const symptomCheck = require("../lib/symptomCheck");
const { aiConfigured } = require("../lib/labReportAi");
const { takeAiQuota } = require("../lib/aiQuota");

const FALLBACK_SPECIALTY = "General Practice";

exports.listExamples = (req, res) => res.status(200).send(symptomCheck.EXAMPLES.map((e) => e.text));

const doctorCount = (specialty) => (specialty ? Doctor.countDocuments({ specialization: specialty }) : 0);

exports.checkSymptoms = async (req, res) => {
  try {
    const { description, age, duration } = req.body || {};
    const text = typeof description === "string" ? description.trim() : "";
    if (text.length < 10) return res.status(400).send({ error: "Describe your symptoms in a sentence or two." });
    if (text.length > 1500) return res.status(400).send({ error: "Keep it under 1500 characters." });
    const hasAge = age !== undefined && age !== null && age !== "";
    if (hasAge && !(Number.isInteger(Number(age)) && Number(age) >= 0 && Number(age) <= 120)) {
      return res.status(400).send({ error: "Enter an age from 0 to 120." });
    }
    if (duration && !Object.hasOwn(symptomCheck.DURATIONS, duration)) {
      return res.status(400).send({ error: "Choose how long it has been going on." });
    }

    const flag = symptomCheck.findRedFlag(text);
    if (flag) return res.status(200).send({ source: "safety", result: symptomCheck.emergencyResult(flag), doctorCount: 0 });

    const example = symptomCheck.matchExample(text);
    if (example) {
      return res.status(200).send({ source: "example", result: example, doctorCount: await doctorCount(example.specialty) });
    }

    if (!aiConfigured()) {
      return res.status(503).send({ error: "The symptom checker isn't switched on for this server. Try one of the examples." });
    }
    const limited = await takeAiQuota({ accountId: req.user.id, ip: req.ip });
    if (limited) return res.status(429).send({ error: limited });

    const found = await Doctor.distinct("specialization");
    const specialties = [...new Set([...found.filter((s) => typeof s === "string" && s.trim()), FALLBACK_SPECIALTY])];

    let outcome;
    try {
      outcome = await symptomCheck.checkSymptoms({
        description: text,
        age: hasAge ? Number(age) : undefined,
        duration: duration || undefined,
        specialties,
      });
    } catch (error) {
      console.error("Symptom check failed:", error.message);
      return res.status(502).send({ error: symptomCheck.FAILED });
    }
    if (outcome.status !== "ready") return res.status(502).send({ error: outcome.error });

    const { result } = outcome;
    const count = result.urgency === "emergency" ? 0 : await doctorCount(result.specialty);
    return res.status(200).send({ source: "ai", result, doctorCount: count });
  } catch (error) {
    console.error("Error checking symptoms:", error);
    return res.status(500).send({ error: "Internal Server Error" });
  }
};
