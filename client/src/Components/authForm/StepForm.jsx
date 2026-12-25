import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import Field from "../common/Field";
import WorkingHoursEditor from "../common/WorkingHoursEditor";
import AuthLayout from "../auth/AuthLayout";
import FormAlert from "../auth/FormAlert";
import useAuthCall from "../../Hooks/useAuthCall";
import useRedirectIfSignedIn from "../../Hooks/useRedirectIfSignedIn";
import { DOCTOR_STEPS, doctorSignupSchema } from "../../Helpers/forms";
import { DEFAULT_HOURS, compactHours, hoursProblem } from "../../Helpers/hours";

const SUBTITLES = [
  "Patients see your name and specialty when they look for a doctor.",
  "Patients can only book inside these hours. You can change them later.",
  "You'll confirm this email with a 4-digit code.",
];

// Doctor sign-up in three steps, one react-hook-form form: each step checks
// its own fields with trigger() before moving on, and the last step submits.
const StepForm = () => {
  useRedirectIfSignedIn("doctor");
  const { regDoctor } = useAuthCall();
  const [step, setStep] = useState(0);
  const [hours, setHours] = useState(DEFAULT_HOURS);
  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(doctorSignupSchema),
    mode: "onTouched",
    defaultValues: { firstname: "", lastname: "", specialization: "", email: "", password: "", confirmPassword: "" },
  });

  const last = step === DOCTOR_STEPS.length - 1;

  const next = async () => {
    const ok = await trigger(DOCTOR_STEPS[step].fields);
    if (!ok || (step === 1 && hoursProblem(hours))) return;
    setStep((s) => s + 1);
  };

  const onSubmit = async ({ firstname, lastname, specialization, email, password }) => {
    const res = await regDoctor({ firstname, lastname, specialization, email, password, availableSlots: hours });
    if (res?.error) setError("root.server", { message: res.error });
  };

  const field = (name, label, props = {}) => (
    <Field name={name} label={label} regVal={name} register={register} errors={errors} {...props} />
  );

  const { firstname, lastname, specialization } = getValues();

  return (
    <AuthLayout role="doctor" mode="signup" title={DOCTOR_STEPS[step].title} subtitle={SUBTITLES[step]} wide={step === 1}>
      <ol className="flex gap-2 mb-5" aria-label="Sign-up steps">
        {DOCTOR_STEPS.map((s, i) => (
          <li
            key={s.title}
            aria-current={i === step ? "step" : undefined}
            className={`h-9 px-4 rounded-full text-[13px] font-semibold flex items-center gap-2 ${
              i === step ? "bg-forest text-white" : i < step ? "bg-sage text-forest" : "bg-white text-forest-400"
            }`}
          >
            <span className="tabular-nums">{i + 1}</span>
            <span className={i === step ? "" : "hidden sm:inline"}>{s.title}</span>
          </li>
        ))}
      </ol>

      <form
        onSubmit={last ? handleSubmit(onSubmit) : (e) => (e.preventDefault(), next())}
        noValidate
        className="rounded-[28px] bg-white p-6 sm:p-7 flex flex-col gap-4"
      >
        <FormAlert message={errors.root?.server?.message} />

        <div className={step === 0 ? "flex flex-col gap-4" : "hidden"}>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("firstname", "First name", { type: "text", autoComplete: "given-name" })}
            {field("lastname", "Last name", { type: "text", autoComplete: "family-name" })}
          </div>
          {field("specialization", "Specialty", { type: "text", placeholder: "e.g. Cardiology" })}
        </div>

        {step === 1 && <WorkingHoursEditor value={hours} onChange={setHours} />}

        <div className={last ? "flex flex-col gap-4" : "hidden"}>
          <div className="rounded-2xl bg-sage-50 px-4 py-3 text-[14px]">
            <div className="font-semibold">
              Dr. {firstname} {lastname}, {specialization}
            </div>
            <div className="text-forest-600 mt-0.5">{compactHours(hours) || "No working hours set"}</div>
          </div>
          {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@clinic.com" })}
          {field("password", "Password", { type: "password", autoComplete: "new-password", placeholder: "At least 8 characters" })}
          {field("confirmPassword", "Password again", { type: "password", autoComplete: "new-password" })}
        </div>

        <div className="flex gap-2 mt-1">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="h-12 px-6 rounded-full bg-sage-100 text-sm font-semibold hover:bg-sage-200"
            >
              Back
            </button>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className={`flex-1 h-12 rounded-full text-white text-sm font-semibold disabled:opacity-60 ${
              last ? "bg-coral hover:bg-coral-600" : "bg-forest hover:bg-forest-800"
            }`}
          >
            {last ? (isSubmitting ? "Creating your account…" : "Create account") : "Continue"}
          </button>
        </div>
      </form>
      <p className="mt-5 text-center text-[14.5px] text-forest-600">
        Already have an account?{" "}
        <Link to="/logindoc" className="font-semibold text-forest underline underline-offset-4 decoration-coral">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default StepForm;
