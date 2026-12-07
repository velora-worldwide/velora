import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0a0a0b",
          900: "#101014",
          800: "#17171c",
        },
        mist: {
          primary: "#f5f5f7",
          secondary: "#a1a1aa",
          faint: "#6d6d74",
        },
        silver: {
          light: "#e5e5e5",
          mid: "#c0c0c8",
          dark: "#8e8e93",
        },
        status: {
          done: "#7fae8d",
          soon: "#c9a86a",
          overdue: "#c07a7a",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-system",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      borderRadius: {
        glass: "18px",
        control: "12px",
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0, 0, 0, 0.45)",
        "glass-sm": "0 4px 16px rgba(0, 0, 0, 0.35)",
      },
      backdropBlur: {
        glass: "14px",
      },
      backgroundImage: {
        "silver-accent": "linear-gradient(135deg, #e5e5e5 0%, #8e8e93 100%)",
        "app-bg":
          "radial-gradient(600px 400px at 15% 0%, rgba(229,229,229,0.06), transparent 60%), linear-gradient(180deg, #0a0a0b 0%, #101014 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
