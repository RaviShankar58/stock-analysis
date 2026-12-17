/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ['"Space Grotesk"', "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        ink: { 950: "#070b17", 900: "#0b1122", 800: "#111a33" },
      },
      keyframes: {
        "fade-up": { "0%": { opacity: 0, transform: "translateY(8px)" }, "100%": { opacity: 1, transform: "translateY(0)" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        flash: { "0%, 100%": { boxShadow: "0 0 0 0 rgba(129,140,248,0)" }, "30%": { boxShadow: "0 0 0 3px rgba(129,140,248,0.7)" } },
        "pop-in": { "0%": { opacity: 0, transform: "scale(0.96)" }, "100%": { opacity: 1, transform: "scale(1)" } },
        needle: { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(var(--angle))" } },
        ring: {
          "0%, 100%": { transform: "rotate(0deg)" },
          "15%, 45%, 75%": { transform: "rotate(14deg)" },
          "30%, 60%, 90%": { transform: "rotate(-14deg)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        shimmer: "shimmer 1.6s infinite",
        flash: "flash 1.6s ease-in-out 2",
        "pop-in": "pop-in 0.15s ease-out both",
        needle: "needle 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both",
        ring: "ring 0.8s ease-in-out",
      },
    },
  },
  plugins: [],
};
