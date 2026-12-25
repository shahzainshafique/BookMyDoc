import { Link } from "react-router-dom";
import DemoButtons from "../../Components/common/DemoButtons";
import { DoctorPreview, PatientPreview } from "../../Components/auth/AuthShowcase";

const STEPS = [
  {
    title: "Find a doctor",
    body: "Search by name or narrow the list by specialty. Every doctor shows the hours they work.",
  },
  {
    title: "Pick an open time",
    body: "Only the half-hour slots that are really free can be picked, so nobody gets double-booked.",
  },
  {
    title: "Change it if plans change",
    body: "Reschedule or cancel from My appointments, and the time goes straight back on the doctor's calendar.",
  },
];

const DOCTOR_FEATURES = [
  ["A week calendar", "Every visit in one view, with the current time marked. Open a visit to move or cancel it."],
  ["Statistics", "Visits per week, your busiest days and hours, and how appointments ended."],
  ["Hours that hold", "Set your working hours once. Patients can't book outside them."],
  ["Walk-ins", "Add patients who call or walk in, and book them yourself."],
];

const SPECIALTIES = [
  "Cardiology",
  "Dermatology",
  "Pediatrics",
  "Orthopedics",
  "Neurology",
  "General Practice",
  "Ophthalmology",
  "Nutrition",
];

const pill = "inline-flex items-center justify-center h-12 px-6 rounded-full text-sm font-semibold transition-colors";

const Landing = () => (
  <div className="min-h-screen bg-sage-100 font-geist text-forest p-3 sm:p-5 flex flex-col gap-4 sm:gap-5">
    <section className="rounded-[28px] sm:rounded-[36px] bg-forest text-white px-5 sm:px-10 xl:px-14 pt-5 pb-10 sm:pb-14 overflow-hidden">
      <header className="flex items-center justify-between gap-4">
        <Link to="/" className="font-display text-2xl font-bold tracking-tight">
          bookmydoc
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a href="#how" className="hidden md:inline-flex h-10 px-4 items-center rounded-full text-sm text-forest-200 hover:text-white">
            How it works
          </a>
          <a href="#doctors" className="hidden md:inline-flex h-10 px-4 items-center rounded-full text-sm text-forest-200 hover:text-white">
            For doctors
          </a>
          <Link to="/patient/login" className="h-10 px-4 inline-flex items-center whitespace-nowrap rounded-full text-sm font-semibold hover:bg-forest-800">
            Sign in
          </Link>
          <Link to="/patient/signup" className="hidden sm:inline-flex h-10 px-5 items-center whitespace-nowrap rounded-full bg-coral text-sm font-semibold hover:bg-coral-600">
            Book a visit
          </Link>
        </nav>
      </header>

      <div className="mt-12 sm:mt-20 grid gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-center">
        <div>
          <h1 className="font-display text-[46px] sm:text-[68px] xl:text-[84px] font-bold tracking-[-0.05em] leading-[0.95]">
            See a doctor this week, not next month.
          </h1>
          <p className="mt-6 text-[17px] sm:text-lg text-forest-200 max-w-[520px] leading-relaxed">
            Browse specialists, see the times that are really open, and book in a few taps. Doctors get a
            calendar that fills itself.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/patient/signup" className={`${pill} bg-coral text-white hover:bg-coral-600`}>
              Book a visit
            </Link>
            <DemoButtons only="patient" />
          </div>
        </div>
        <div className="relative flex flex-col gap-4 lg:pl-6">
          <PatientPreview />
          <div className="hidden sm:block lg:-mt-2 lg:ml-16">
            <DoctorPreview />
          </div>
        </div>
      </div>
    </section>

    <section id="how" className="rounded-[28px] sm:rounded-[36px] bg-white px-5 sm:px-10 xl:px-14 py-10 sm:py-14">
      <h2 className="font-display text-[34px] sm:text-[44px] font-bold tracking-[-0.04em] leading-tight max-w-[620px]">
        Booking takes three steps
      </h2>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className={`rounded-[24px] p-6 ${i === 1 ? "bg-coral text-white" : "bg-sage-50"}`}>
            <span className="font-display text-[56px] font-bold leading-none tracking-[-0.05em]">{i + 1}</span>
            <h3 className="mt-6 font-display text-xl font-bold tracking-[-0.02em]">{step.title}</h3>
            <p className={`mt-2 text-[15px] leading-relaxed ${i === 1 ? "text-white/90" : "text-forest-600"}`}>
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </section>

    <section id="doctors" className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="rounded-[28px] sm:rounded-[36px] bg-sage px-5 sm:px-10 py-10 sm:py-12 flex flex-col justify-between gap-8">
        <div>
          <h2 className="font-display text-[34px] sm:text-[44px] font-bold tracking-[-0.04em] leading-[1.02]">
            Made for the doctor&apos;s side too
          </h2>
          <p className="mt-4 text-[16px] text-forest-600 leading-relaxed max-w-[440px]">
            Patients book into your hours, and everything else follows: the calendar, the day&apos;s list and the
            numbers.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/regdoc" className={`${pill} bg-forest text-white hover:bg-forest-800`}>
            Sign up as a doctor
          </Link>
          <DemoButtons only="doctor" className="[&>button]:bg-white [&>button:hover]:bg-sage-50" />
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {DOCTOR_FEATURES.map(([title, body]) => (
          <li key={title} className="rounded-[28px] bg-white p-6">
            <h3 className="font-display text-xl font-bold tracking-[-0.02em]">{title}</h3>
            <p className="mt-2 text-[15px] text-forest-600 leading-relaxed">{body}</p>
          </li>
        ))}
      </ul>
    </section>

    <section className="rounded-[28px] sm:rounded-[36px] bg-white px-5 sm:px-10 xl:px-14 py-10 flex flex-col lg:flex-row lg:items-center gap-6 lg:gap-12">
      <h2 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.03em] lg:w-[300px] flex-none">
        Eight specialties in the demo
      </h2>
      <ul className="flex flex-wrap gap-2">
        {SPECIALTIES.map((s) => (
          <li key={s} className="h-10 px-4 rounded-full bg-sage-100 text-[14.5px] font-medium flex items-center">
            {s}
          </li>
        ))}
      </ul>
    </section>

    <footer className="px-2 sm:px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13.5px] text-forest-600">
      <span className="font-display text-lg font-bold text-forest">bookmydoc</span>
      <span>A showcase project built with React, Express and MongoDB. Demo data is made up and resets every night.</span>
    </footer>
  </div>
);

export default Landing;
