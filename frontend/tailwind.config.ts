import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["Plus Jakarta Sans", "Inter", "sans-serif"],
      },
      colors: {
        obsidian: "#070B14",
        charcoal: "#111827",
        navy: {
          950: "#060A15",
          900: "#0B1120",
          800: "#172033",
          700: "#28354D",
        },
        gold: {
          50: "#FCF9EE",
          100: "#F7EFCF",
          300: "#E5C878",
          400: "#D4AF37",
          500: "#C8A24D",
          600: "#A88332",
        },
        brand: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          500: "#6366F1",
          600: "#4F46E5",
          700: "#4338CA",
        },
        accent: {
          500: "#14B8A6",
          600: "#0D9488",
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
