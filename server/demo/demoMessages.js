// Demo chat threads, as [patient index, [from, text, minutes before now, read?]...].
// Patient 0 is the demo patient; the demo doctor is on every thread.
const DEMO_THREADS = [
  [
    0,
    [
      ["patient", "Hi Dr. Mitchell, I started the iron tablets on Monday. Is it normal that they make me a bit queasy?", 2 * 24 * 60, true],
      ["doctor", "Hi Alex, yes, that's common in the first week. Try taking it with a small snack and orange juice rather than on an empty stomach.", 2 * 24 * 60 - 40, true],
      ["patient", "That helps, thank you. Should I still avoid tea with it?", 26 * 60, true],
      ["doctor", "Yes, keep tea and coffee at least an hour away from the tablet. They stop the iron being absorbed.", 25 * 60, true],
      ["doctor", "Also, the gynaecology referral has been sent. They should call you within two weeks to book.", 90, false],
    ],
  ],
  [
    1,
    [
      ["patient", "Good morning doctor. My blood pressure reading at home was 148/92 this morning. Should I be worried?", 50, false],
      ["patient", "I took it twice and got about the same.", 48, false],
    ],
  ],
];

module.exports = { DEMO_THREADS };
