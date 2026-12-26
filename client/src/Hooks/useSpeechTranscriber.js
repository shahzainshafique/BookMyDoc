import { useEffect, useRef, useState } from "react";

const Recognition = () =>
  typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null;

export const speechSupported = () => Boolean(Recognition());

// Turns this person's speech into lines of text while `active` is true,
// using the browser's own speech recognition, and calls `onLine` with each
// finished line. Restarts itself when the browser stops listening, and
// stops for good when `active` turns false.
const useSpeechTranscriber = (active, onLine) => {
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const onLineRef = useRef(onLine);
  onLineRef.current = onLine;

  useEffect(() => {
    const Ctor = Recognition();
    if (!active || !Ctor) return undefined;
    let running = true;
    let failures = 0;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || "en-US";
    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      failures = 0;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result.isFinal ? result[0]?.transcript?.trim() : "";
        if (text) onLineRef.current(text);
      }
    };
    rec.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        running = false;
        setProblem("Your browser blocked speech recognition, so only the other side is being transcribed.");
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        failures += 1;
      }
    };
    rec.onend = () => {
      setListening(false);
      if (running && failures < 5) {
        try {
          rec.start();
        } catch {
          /* already restarting */
        }
      }
    };
    try {
      rec.start();
    } catch {
      setProblem("Speech recognition couldn't start in this browser.");
    }
    return () => {
      running = false;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
      setListening(false);
    };
  }, [active]);

  return { listening, problem, supported: speechSupported() };
};

export default useSpeechTranscriber;
