/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "selector",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Doctor workspace palette: deep forest, coral for "now" and the
        // next patient, sage surfaces.
        forest: { DEFAULT: "#10241D", 800: "#1B3529", 600: "#3D5A4E", 400: "#6B7C74", 300: "#8C9A93", 200: "#B7C7BF" },
        coral: { DEFAULT: "#FF6B4A", 600: "#E5502F", 300: "#FF8E73", 100: "#FFE2DA" },
        sage: { DEFAULT: "#DCEBE2", 50: "#F4F8F5", 100: "#EEF2EE", 200: "#E8F0EB", 300: "#C9DCD0" },
        primary: {
          50: "#eff6ff",
          100: "#dbeafe",
          200: "#bfdbfe",
          300: "#93c5fd",
          400: "#60a5fa",
          500: "#3b82f6",
          600: "#2563eb",
          700: "#1d4ed8",
          800: "#1e40af",
          900: "#1e3a8a",
          950: "#172554",
        },
      },
    },
    fontFamily: {
      geist: ["Geist", "ui-sans-serif", "system-ui", "sans-serif"],
      display: ["Bricolage Grotesque", "Geist", "ui-sans-serif", "system-ui", "sans-serif"],
      body: [
        "Open Sans",
        "ui-sans-serif",
        "system-ui",
        "-apple-system",
        "system-ui",
        "Segoe UI",
        "Roboto",
        "Helvetica Neue",
        "Arial",
        "Noto Sans",
        "sans-serif",
        "Apple Color Emoji",
        "Segoe UI Emoji",
        "Segoe UI Symbol",
        "Noto Color Emoji",
      ],
      sans: [
        "Open Sans",
        "ui-sans-serif",
        "system-ui",
        "-apple-system",
        "system-ui",
        "Segoe UI",
        "Roboto",
        "Helvetica Neue",
        "Arial",
        "Noto Sans",
        "sans-serif",
        "Apple Color Emoji",
        "Segoe UI Emoji",
        "Segoe UI Symbol",
        "Noto Color Emoji",
      ],
    },
  },

  plugins: [],
};
