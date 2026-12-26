// The demo patient's last video visit with the demo doctor: a follow-up on
// the blood count in the demo lab reports, with its transcript and the
// notes the doctor shared.
const DEMO_TRANSCRIPT = [
  ["doctor", "Hi Alex, thanks for joining. I wanted to go through your blood test from last week."],
  ["patient", "Sure. I saw some numbers were marked low and I wasn't sure what that meant."],
  ["doctor", "Your haemoglobin is a little low at 11.4, and your iron stores, the ferritin, are low at 9. Together that points to mild iron deficiency anaemia."],
  ["doctor", "Have you been feeling more tired than usual?"],
  ["patient", "Yes, for about two months. I get out of breath on the stairs at work and I've had a few headaches."],
  ["doctor", "Any heavy periods, blood in your stool, or changes to your diet?"],
  ["patient", "My periods have been heavier this year. I also stopped eating red meat around six months ago."],
  ["doctor", "That would explain it. No chest pain or dizziness when you stand up?"],
  ["patient", "No, nothing like that."],
  ["doctor", "Good. I'd like you to start ferrous sulfate 200 milligrams once a day, taken with orange juice and not with tea or coffee. It can upset your stomach a little or darken your stool, which is normal."],
  ["doctor", "I'll also refer you to gynaecology about the heavier periods, and we'll repeat the blood count in eight weeks."],
  ["patient", "Okay. Should I change what I eat as well?"],
  ["doctor", "Yes, beans, lentils, spinach and fortified cereals all help. If you feel short of breath at rest, get chest pain or feel faint, book an earlier visit or get urgent help."],
  ["patient", "Got it, thank you."],
];

const DEMO_NOTES = {
  complaint: "Follow-up of low blood count; tiredness for two months.",
  history:
    "Fatigue for ~2 months, breathless on stairs, occasional headaches. Heavier menstrual periods this year. Stopped eating red meat ~6 months ago. Denies chest pain, postural dizziness and blood in stool.",
  findings:
    "Video visit, no examination. CBC: Hb 11.4 g/dL (low), Hct 35.1% (low), MCV 78 fL (low), ferritin 9 ng/mL (low). WCC and platelets within range.",
  assessment: "Mild iron deficiency anaemia, likely from heavier periods and lower dietary iron.",
  plan:
    "Ferrous sulfate 200 mg once daily with orange juice, not with tea or coffee; warned about stomach upset and dark stools. Dietary iron advice. Referral to gynaecology for heavier periods. Repeat CBC in 8 weeks.",
  followUp:
    "Repeat CBC and review in 8 weeks. Earlier visit or urgent help for breathlessness at rest, chest pain or fainting.",
  patientSummary:
    "Your blood test shows mild anaemia because your iron is low, which explains the tiredness and breathlessness. Take one iron tablet (ferrous sulfate 200 mg) a day with orange juice, not with tea or coffee; it can upset your stomach or darken your stool, which is normal. Eat more beans, lentils, spinach and fortified cereals. We're referring you to gynaecology about your heavier periods and will repeat the blood test in 8 weeks. Get help sooner if you feel short of breath at rest, have chest pain or feel faint.",
};

module.exports = { DEMO_TRANSCRIPT, DEMO_NOTES };
