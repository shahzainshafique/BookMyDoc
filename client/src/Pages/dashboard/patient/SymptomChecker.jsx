import { useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import PatientShell from "../../../Components/dashboard/patient/workspace/PatientShell";
import useSymptomCheck from "../../../Hooks/useSymptomCheck";
import { symptomSchema } from "../../../Helpers/forms";

const DURATIONS = [
  ["", "Not sure"],
  ["today", "Started today"],
  ["few-days", "A few days"],
  ["week-plus", "More than a week"],
  ["month-plus", "More than a month"],
];

const URGENCY = {
  emergency: { title: "Get emergency help now", cls: "bg-coral-600 text-white", sub: "text-white/90" },
  urgent: { title: "See a doctor today", cls: "bg-coral text-white", sub: "text-white/90" },
  soon: { title: "Book a visit in the next few days", cls: "bg-forest text-white", sub: "text-forest-200" },
  routine: { title: "A regular appointment is fine", cls: "bg-sage text-forest", sub: "text-forest-600" },
};

const fieldCls =
  "w-full rounded-[18px] bg-sage-50 px-4 text-[15px] ring-1 ring-inset ring-sage-300 placeholder:text-forest-300 focus:outline-none focus:ring-2 focus:ring-forest";

const List = ({ title, items }) =>
  items?.length ? (
    <section>
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-2 flex flex-col gap-1.5 text-[15px] text-forest-600">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-coral" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  ) : null;
List.propTypes = { title: PropTypes.string.isRequired, items: PropTypes.arrayOf(PropTypes.string) };

const Result = ({ answer, headingRef }) => {
  const { result, doctorCount } = answer;
  const u = URGENCY[result.urgency] || URGENCY.routine;
  const emergency = result.urgency === "emergency";
  return (
    <article className="flex flex-col gap-4" aria-labelledby="result-title">
      <div className={`rounded-[28px] p-6 sm:p-7 ${u.cls}`}>
        <h2
          id="result-title"
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-[30px] sm:text-[34px] font-bold tracking-[-0.03em] leading-tight focus:outline-none"
        >
          {u.title}
        </h2>
        <p className={`mt-2 text-[16px] leading-relaxed ${u.sub}`}>{result.summary}</p>
        {!emergency && result.specialty && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              to={`/patientdash?specialty=${encodeURIComponent(result.specialty)}`}
              className={`h-11 px-5 inline-flex items-center rounded-full text-sm font-semibold ${
                result.urgency === "routine" ? "bg-forest text-white" : "bg-white text-forest"
              }`}
            >
              Book a {result.specialty} doctor
            </Link>
            <span className={`text-[14px] ${u.sub}`}>
              {doctorCount === 1 ? "1 doctor on BookMyDoc" : `${doctorCount} doctors on BookMyDoc`}
            </span>
          </div>
        )}
      </div>
      {!emergency && (
        <div className="rounded-[28px] bg-white p-6 sm:p-7 flex flex-col gap-5">
          <List title="Why" items={result.reasons} />
          <List title="Get help sooner if you notice" items={result.watchFor} />
          <List title="Questions to ask the doctor" items={result.askDoctor} />
        </div>
      )}
      <p className="text-[13px] text-forest-600 px-1">
        {answer.source === "safety"
          ? "This answer comes from a fixed safety check, not AI."
          : "Written by AI. It isn't a diagnosis or medical advice and can be wrong."}{" "}
        If you feel very unwell or are worried, call a doctor or your local emergency number.
      </p>
    </article>
  );
};
Result.propTypes = {
  answer: PropTypes.shape({ result: PropTypes.object, doctorCount: PropTypes.number, source: PropTypes.string }).isRequired,
  headingRef: PropTypes.object,
};

// Describe what's wrong; get which kind of doctor to see, how soon, and a
// link to book one. Emergency signs get an instant answer without AI.
const SymptomChecker = () => {
  const { examples, check } = useSymptomCheck();
  const [answer, setAnswer] = useState(null);
  const [problem, setProblem] = useState("");
  const headingRef = useRef(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(symptomSchema),
    defaultValues: { description: "", age: "", duration: "" },
  });

  const onSubmit = async ({ description, age, duration }) => {
    setProblem("");
    const res = await check({ description, ...(age ? { age: Number(age) } : {}), ...(duration ? { duration } : {}) });
    if (res.error) {
      setAnswer(null);
      setProblem(res.error);
      return;
    }
    setAnswer(res);
    // Move to the answer; on a phone it sits below the form.
    requestAnimationFrame(() => {
      const heading = headingRef.current;
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const top = heading.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.6) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        heading.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
    });
  };

  return (
    <PatientShell>
      <header>
        <h1 className="font-display text-4xl sm:text-[44px] font-bold tracking-[-0.04em] leading-none">Check symptoms</h1>
        <p className="mt-2 text-[15px] text-forest-600 max-w-[62ch]">
          Tell us what&apos;s going on, and we&apos;ll suggest which kind of doctor to see and how soon. If anything
          sounds like an emergency, you&apos;ll be told straight away.
        </p>
      </header>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="rounded-[28px] bg-white p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <label htmlFor="sc-description" className="font-semibold">
              What are your symptoms?
            </label>
            <p id="sc-hint" className="text-[13.5px] text-forest-600">
              Where it hurts, what it feels like, and anything that makes it better or worse.
            </p>
            <textarea
              id="sc-description"
              rows={6}
              aria-describedby="sc-hint"
              aria-invalid={errors.description ? "true" : "false"}
              className={`${fieldCls} mt-2 py-3 resize-y`}
              placeholder="For example: a sore throat and a temperature since Monday, worse when I swallow"
              {...register("description")}
            />
            {errors.description && <p className="mt-1 text-sm text-coral-600">{errors.description.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sc-age" className="text-[14px] font-medium">
                Age <span className="text-forest-400 font-normal">(optional)</span>
              </label>
              <input
                id="sc-age"
                inputMode="numeric"
                aria-invalid={errors.age ? "true" : "false"}
                className={`${fieldCls} mt-1 h-11`}
                {...register("age")}
              />
              {errors.age && <p className="mt-1 text-sm text-coral-600">{errors.age.message}</p>}
            </div>
            <div>
              <label htmlFor="sc-duration" className="text-[14px] font-medium">
                How long?
              </label>
              <select id="sc-duration" className={`${fieldCls} mt-1 h-11`} {...register("duration")}>
                {DURATIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="h-12 rounded-full bg-coral text-white font-semibold hover:bg-coral-600 disabled:opacity-60"
          >
            {isSubmitting ? "Checking…" : "Check my symptoms"}
          </button>

          {examples.length > 0 && (
            <div className="border-t border-sage-200 pt-4">
              <p className="text-[13.5px] text-forest-600">Or try an example</p>
              <div className="mt-2 flex flex-col gap-2">
                {examples.map((text) => (
                  <button
                    key={text}
                    type="button"
                    onClick={() => {
                      setValue("description", text, { shouldValidate: true });
                      setValue("age", "");
                      setValue("duration", "");
                    }}
                    className="text-left rounded-[16px] bg-sage-50 px-4 py-2.5 text-[14px] hover:bg-sage-200"
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <div aria-live="polite">
          {isSubmitting && (
            <div className="rounded-[28px] bg-white p-6">
              <p className="font-semibold">Reading what you wrote…</p>
              <p className="mt-1 text-[14.5px] text-forest-600">This can take up to a minute.</p>
            </div>
          )}
          {!isSubmitting && problem && (
            <div role="alert" className="rounded-[28px] bg-coral-100 p-6">
              <p className="font-semibold">Couldn&apos;t check that</p>
              <p className="mt-1 text-[14.5px]">{problem}</p>
            </div>
          )}
          {!isSubmitting && answer && <Result answer={answer} headingRef={headingRef} />}
          {!isSubmitting && !answer && !problem && (
            <div className="rounded-[28px] border-2 border-dashed border-sage-300 p-6 text-[15px] text-forest-600">
              Your answer appears here: which kind of doctor, how soon, what to watch for, and a link to book.
            </div>
          )}
        </div>
      </div>
    </PatientShell>
  );
};

export default SymptomChecker;
