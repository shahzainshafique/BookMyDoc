import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import useAuthCall from "../../../Hooks/useAuthCall";

const OTP_LENGTH = 4;
const RESEND_COOLDOWN_SECONDS = 30;

const maskEmail = (email) => {
  if (!email || !email.includes("@")) return "";
  const [localPart, domainPart] = email.split("@");
  const maskedLocal =
    localPart.slice(0, 1) + "*".repeat(Math.max(localPart.length - 2, 0));
  const domainName = domainPart.split(".")[0];
  const topLevelDomain = domainPart.slice(domainName.length);
  const maskedDomain =
    domainName.charAt(0) + "*".repeat(Math.max(domainName.length - 1, 0));
  return `${maskedLocal}@${maskedDomain}${topLevelDomain}`;
};

const Otp = () => {
  const { reqOTP, verifyOtp } = useAuthCall();
  const userEmail = useSelector((state) => state.auth.currentUser);

  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(""));
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [message, setMessage] = useState("");
  const inputRefs = useRef([]);
  const otpRequested = useRef(false);

  const sendCode = async () => {
    setMessage("");
    const result = await reqOTP({ email: userEmail, userType: "doctor" });
    setCooldown(RESEND_COOLDOWN_SECONDS);
    if (result?.error) setMessage(result.error);
  };

  useEffect(() => {
    // Request the code once per visit, even when StrictMode runs effects twice.
    if (otpRequested.current || !userEmail) return;
    otpRequested.current = true;
    sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async (code) => {
    if (verifying || code.length !== OTP_LENGTH) return;
    setVerifying(true);
    setMessage("");
    const ok = await verifyOtp({ email: userEmail, otp: code });
    if (!ok) {
      setDigits(Array(OTP_LENGTH).fill(""));
      setVerifying(false);
      inputRefs.current[0]?.focus();
    }
  };

  const handleChange = (index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    if (digit && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    if (next.every(Boolean)) submit(next.join(""));
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "ArrowLeft" && index > 0) inputRefs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      setDigits(next);
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH)
      .fill("")
      .map((_, i) => pasted[i] || "");
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, OTP_LENGTH - 1)]?.focus();
    if (pasted.length === OTP_LENGTH) submit(pasted);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submit(digits.join(""));
  };

  if (!userEmail) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-8 mx-auto md:h-screen lg:py-0">
        <div className="max-w-md mx-auto text-center bg-white px-4 sm:px-8 py-10 rounded-xl shadow">
          <h1 className="text-2xl font-bold mb-3">Email Verification</h1>
          <p className="text-[15px] text-slate-500 mb-4">
            Sign up or log in first, and we&apos;ll send your code.
          </p>
          <Link className="font-medium text-indigo-500 hover:text-indigo-600" to="/logindoc">
            Go to login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center px-6 py-8 mx-auto md:h-screen lg:py-0">
      <div className="max-w-md mx-auto text-center bg-white px-4 sm:px-8 py-10 rounded-xl shadow">
        <header className="mb-8">
          <h1 className="text-2xl font-bold mb-1">Email Verification</h1>
          <p className="text-[15px] text-slate-500">
            Enter the 4-digit verification code that was sent to your email:{" "}
            <strong>{maskEmail(userEmail)}</strong>
          </p>
        </header>
        <form id="otp-form" onSubmit={handleSubmit}>
          <div className="flex items-center justify-center gap-3">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => (inputRefs.current[index] = el)}
                value={digit}
                disabled={verifying}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                aria-label={`Digit ${index + 1}`}
                className="w-14 h-14 text-center text-2xl font-extrabold text-slate-900 bg-slate-100 border border-transparent hover:border-slate-200 appearance-none rounded p-4 outline-none focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                maxLength="1"
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
              />
            ))}
          </div>
          <div className="max-w-[260px] mx-auto mt-4">
            <button
              type="submit"
              disabled={verifying || !digits.every(Boolean)}
              className="w-full inline-flex justify-center whitespace-nowrap disabled:bg-gray-400 rounded-lg bg-primary-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-950/10 hover:bg-indigo-600 focus:outline-none focus:ring focus:ring-indigo-300 focus-visible:outline-none focus-visible:ring focus-visible:ring-indigo-300 transition-colors duration-150"
            >
              {verifying ? "Verifying…" : "Verify Account"}
            </button>
          </div>
        </form>
        {message && <p className="text-sm text-red-500 mt-3">{message}</p>}
        <div className="text-sm text-slate-500 mt-4">
          Didn&apos;t receive code?{" "}
          <button
            type="button"
            className="font-medium text-indigo-500 hover:text-indigo-600 disabled:text-slate-400"
            disabled={cooldown > 0}
            onClick={sendCode}
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Otp;
