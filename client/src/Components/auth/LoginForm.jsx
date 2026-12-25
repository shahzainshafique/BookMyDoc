import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import Field from "../common/Field";
import DemoButtons from "../common/DemoButtons";
import FormAlert from "./FormAlert";
import AuthLayout from "./AuthLayout";
import useAuthCall from "../../Hooks/useAuthCall";
import useRedirectIfSignedIn from "../../Hooks/useRedirectIfSignedIn";
import { loginSchema } from "../../Helpers/forms";

const SIGNUP = { patient: "/patient/signup", doctor: "/regdoc" };

const LoginForm = ({ role }) => {
  useRedirectIfSignedIn(role);
  const { loginDoctor, loginPatient } = useAuthCall();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: yupResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = async (values) => {
    const login = role === "doctor" ? loginDoctor : loginPatient;
    const res = await login({ email: values.email.trim(), password: values.password });
    if (res?.error) setError("root.server", { message: res.error });
  };

  return (
    <AuthLayout
      role={role}
      mode="login"
      title="Welcome back"
      subtitle={role === "doctor" ? "Sign in to see your calendar." : "Sign in to book or change a visit."}
    >
      <div className="rounded-[28px] bg-white p-6 sm:p-7 flex flex-col gap-5">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
          <FormAlert message={errors.root?.server?.message} />
          <Field
            name="email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            regVal="email"
            register={register}
            errors={errors}
          />
          <Field
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            regVal="password"
            register={register}
            errors={errors}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="h-12 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:opacity-60"
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <div className="flex items-center gap-3 text-[13px] text-forest-400">
          <span className="flex-1 h-px bg-sage-200" />
          or look around first
          <span className="flex-1 h-px bg-sage-200" />
        </div>
        <DemoButtons only={role} className="[&>button]:w-full" />
      </div>
      <p className="mt-5 text-center text-[14.5px] text-forest-600">
        New here?{" "}
        <Link to={SIGNUP[role]} className="font-semibold text-forest underline underline-offset-4 decoration-coral">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
};

LoginForm.propTypes = { role: PropTypes.oneOf(["doctor", "patient"]).isRequired };

export default LoginForm;
