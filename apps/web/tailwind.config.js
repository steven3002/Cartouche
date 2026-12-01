/**
 * Design tokens. The palette is the mood board's (olive ink, lime, cream) plus four fixed status
 * colours; every text and boundary pair is checked for WCAG 2.2 AA contrast.
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FAF9F5",
        card: "#FFFFFF",
        sage: "#F2F3EE",
        ink: { DEFAULT: "#12160F", 2: "#232A1E" },
        muted: { DEFAULT: "#565C50", dark: "#B9BFB0" },
        line: { DEFAULT: "#E7E9E0", strong: "#7D8374" },
        lime: { DEFAULT: "#D7F76E", 2: "#B9E838", deep: "#88B614" },
        verified: { DEFAULT: "#2F6B1E", tint: "#E9F5D8" },
        warning: { DEFAULT: "#8A4B00", tint: "#FFF1D6" },
        danger: { DEFAULT: "#B42318", tint: "#FDECEA" },
        diff: "#FFD5CF",
        neutral: { tint: "#EEF0E9" },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ['"Instrument Serif"', "Georgia", "serif"],
        mono: ['"Atkinson Hyperlegible Mono"', "ui-monospace", "Menlo", "Consolas", "monospace"],
      },
      borderRadius: { card: "22px", panel: "28px", hero: "36px" },
      boxShadow: {
        card: "0 20px 50px rgba(18,22,15,0.10)",
        soft: "0 14px 40px rgba(18,22,15,0.06)",
        lift: "0 24px 60px rgba(17,21,14,0.22)",
        glow: "0 0 0 3px #FFFFFF, 0 0 14px 2px rgba(185,232,56,0.95)",
      },
      transitionTimingFunction: { out: "cubic-bezier(0.2, 0, 0, 1)" },
      maxWidth: { app: "760px", wide: "1200px" },
    },
  },
  plugins: [],
};
