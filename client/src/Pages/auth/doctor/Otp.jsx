import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

import AuthLayout from "../../../Components/auth/AuthLayout";
import FormAlert from "../../../Components/auth/FormAlert";
import useAuthCall from "../../../Hooks/useAuthCall";
import useOtpCode from "../../../Hooks/useOtpCode";
import { maskEmail } from "../../../Helpers/forms";

const OTP_LENGTH = 4;
const RESEND_COOLDOWN_SECONDS = 30;

// The resend countdown, ticking once a second down to zero.
const useCountdown = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (seconds <= 0) return undefined;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return [seconds, setSeconds];
};

const Otp = () => {
  const { reqOTP, verifyOtp } = useAuthCall();
  const userEmail = useSelector((state) => state.auth.currentUser);
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState("");
  const [cooldown, setCooldown] = useCountdown();
  const requested = useRef(false);

  const verify = async (code) => {
    if (verifying || code.length !== OTP_LENGTH) return;
    setVerifying(true);
    setMessage("");
    const ok = await verifyOtp({ email: userEmail, otp: code });
    if (!ok) {
      setVerifying(false);
      otp.clear();
    }
  };

  const otp = useOtpCode(OTP_LENGTH, verify);

  const sendCode = async () => {
    setMessage("");
    const result = await reqOTP({ email: userEmail, userType: "doctor" });
    setCooldown(RESEND_COOLDOWN_SECONDS);
    if (result?.error) setMessage(result.error);
  };

  useEffect(() => {
    // Request the code once per visit, even when StrictMode runs effects twice.
    if (requested.current || !userEmail) return;
    requested.current = true;
    sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]);

  if (!userEmail) {
    return (
      <AuthLayout role="doctor" title="Check your email" subtitle="Sign up or sign in first, and we'll send your code.">
        <Link
          to="/logindoc"
          className="inline-flex items-center h-12 px-6 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800"
        >
          Go to sign in
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      role="doctor"
      title="Check your email"
      subtitle={
        <>
          We sent a 4-digit code to <strong className="text-forest">{maskEmail(userEmail)}</strong>.
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify(otp.code);
        }}
        className="rounded-[28px] bg-white p-6 sm:p-7 flex flex-col gap-5"
      >
        <FormAlert message={message} />
        <div className="flex justify-center gap-3">
          {otp.digits.map((_, index) => (
            <input
              key={index}
              {...otp.inputProps(index)}
              disabled={verifying}
              className="w-16 h-[72px] text-center font-display text-[32px] font-bold rounded-[20px] bg-sage-50 ring-1 ring-inset ring-sage-300 text-forest focus:outline-none focus:ring-2 focus:ring-forest disabled:opacity-60"
            />
          ))}
        </div>
        <button
          type="submit"
          disabled={verifying || !otp.complete}
          className="h-12 rounded-full bg-forest text-white text-sm font-semibold hover:bg-forest-800 disabled:bg-sage-100 disabled:text-forest-300"
        >
          {verifying ? "Checking…" : "Verify email"}
        </button>
        <p className="text-center text-[14px] text-forest-600">
          No code?{" "}
          <button
            type="button"
            className="font-semibold text-forest underline underline-offset-4 decoration-coral disabled:no-underline disabled:text-forest-400"
            disabled={cooldown > 0}
            onClick={sendCode}
          >
            {cooldown > 0 ? `Send again in ${cooldown}s` : "Send it again"}
          </button>
        </p>
      </form>
    </AuthLayout>
  );
};

export default Otp;
