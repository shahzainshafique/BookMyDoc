import { useRef, useState } from "react";

// State and keyboard handling for a row of one-digit code boxes. Calls
// onComplete(code) as soon as every box is filled, typed or pasted.
const useOtpCode = (length, onComplete) => {
  const [digits, setDigits] = useState(Array(length).fill(""));
  const refs = useRef([]);

  const focus = (index) => refs.current[index]?.focus();

  const update = (next) => {
    setDigits(next);
    if (next.every(Boolean)) onComplete(next.join(""));
  };

  const inputProps = (index) => ({
    ref: (el) => (refs.current[index] = el),
    value: digits[index],
    type: "text",
    inputMode: "numeric",
    maxLength: 1,
    autoComplete: index === 0 ? "one-time-code" : "off",
    "aria-label": `Digit ${index + 1}`,
    onChange: (e) => {
      const digit = e.target.value.replace(/\D/g, "").slice(-1);
      const next = [...digits];
      next[index] = digit;
      if (digit && index < length - 1) focus(index + 1);
      update(next);
    },
    onKeyDown: (e) => {
      if (e.key === "ArrowLeft" && index > 0) focus(index - 1);
      if (e.key === "ArrowRight" && index < length - 1) focus(index + 1);
      if (e.key === "Backspace" && !digits[index] && index > 0) {
        e.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        setDigits(next);
        focus(index - 1);
      }
    },
    onPaste: (e) => {
      const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
      if (!pasted) return;
      e.preventDefault();
      focus(Math.min(pasted.length, length - 1));
      update(Array.from({ length }, (_, i) => pasted[i] || ""));
    },
  });

  const clear = () => {
    setDigits(Array(length).fill(""));
    focus(0);
  };

  return { digits, code: digits.join(""), complete: digits.every(Boolean), inputProps, clear };
};

export default useOtpCode;
