import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { toast } from "react-toastify";

import Field from "../../../Components/common/Field";
import AuthLayout from "../../../Components/auth/AuthLayout";
import FormAlert from "../../../Components/auth/FormAlert";
import useAuthCall from "../../../Hooks/useAuthCall";
import useRedirectIfSignedIn from "../../../Hooks/useRedirectIfSignedIn";
import { patientSignupSchema } from "../../../Helpers/forms";

const RegisterPatient = () => {
  useRedirectIfSignedIn("patient");
  const navigate = useNavigate();
  const { regPatient } = useAuthCall();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(patientSignupSchema),
    defaultValues: { firstname: "", lastname: "", phonenumber: "", email: "", password: "" },
  });

  const onSubmit = async (values) => {
    const res = await regPatient(values);
    if (res?.error) {
      setError("root.server", { message: res.error });
      return;
    }
    toast.success("Account created. Sign in to book your first visit.", { position: "top-center" });
    navigate("/patient/login");
  };

  const field = (name, label, props = {}) => (
    <Field name={name} label={label} regVal={name} register={register} errors={errors} {...props} />
  );

  return (
    <AuthLayout
      role="patient"
      mode="signup"
      title="Create your account"
      subtitle="It takes a minute, and you can book straight after."
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="rounded-[28px] bg-white p-6 sm:p-7 flex flex-col gap-4"
      >
        <FormAlert message={errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          {field("firstname", "First name", { type: "text", autoComplete: "given-name" })}
          {field("lastname", "Last name", { type: "text", autoComplete: "family-name" })}
        </div>
        {field("phonenumber", "Phone", { type: "tel", autoComplete: "tel", placeholder: "0300 1234567" })}
        {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
        {field("password", "Password", { type: "password", autoComplete: "new-password", placeholder: "At least 8 characters" })}
        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-1 h-12 rounded-full bg-coral text-white text-sm font-semibold hover:bg-coral-600 disabled:opacity-60"
        >
          {isSubmitting ? "Creating your account…" : "Create account"}
        </button>
      </form>
      <p className="mt-5 text-center text-[14.5px] text-forest-600">
        Already have an account?{" "}
        <Link to="/patient/login" className="font-semibold text-forest underline underline-offset-4 decoration-coral">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterPatient;
