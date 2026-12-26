import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./context/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        pine: {
          deep: "#10281F",
          DEFAULT: "#18392D",
          soft: "#1E4435",
        },
        forest: {
          DEFAULT: "#24533E",
          light: "#2D654C",
        },
        jade: {
          DEFAULT: "#477F62",
          dark: "#3A6A51",
          light: "#5C9778",
        },
        sage: {
          DEFAULT: "#8FB99A",
          soft: "#A4C9AE",
        },
        moss: {
          DEFAULT: "#B8D5B5",
          soft: "#CBE2C9",
        },
        lime: {
          fresh: "#C5E68A",
          deep: "#AED46A",
        },
        mint: {
          pale: "#E2EFE3",
          bright: "#EEF6EE",
        },
        ink: {
          primary: "#F1F5EF",
          secondary: "#AFC4B4",
          dark: "#10281F",
          "dark-muted": "#2E5242",
        },
        cricket: {
          ball: "#C93B3B",
          "ball-soft": "#FBEAEA",
          boundary: "#F2C14E",
          "boundary-dark": "#5A4100",
          extra: "#D1EFEA",
          "extra-dark": "#134E4A",
        },
      },
      fontFamily: {
        display: [
          '"Space Grotesk"',
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        mono: [
          '"JetBrains Mono"',
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "monospace",
        ],
      },
      boxShadow: {
        editorial: "0 18px 42px -20px rgba(10, 26, 20, 0.55)",
        card: "0 8px 24px -14px rgba(10, 26, 20, 0.4)",
        lift: "0 14px 32px -14px rgba(10, 26, 20, 0.5)",
      },
      keyframes: {
        pulseLive: {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.5", transform: "scale(1.18)" },
        },
        slideIn: {
          "0%": { opacity: "0", transform: "translateY(-6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        scorePop: {
          "0%": { transform: "scale(1)" },
          "35%": { transform: "scale(1.04)" },
          "100%": { transform: "scale(1)" },
        },
      },
      animation: {
        "pulse-live": "pulseLive 1.8s ease-in-out infinite",
        "slide-in": "slideIn 0.24s ease-out",
        "score-pop": "scorePop 0.35s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
