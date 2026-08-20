/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0B1220",
          900: "#111A2C",
          800: "#1B2740",
          700: "#27354F",
          600: "#3B4A68",
        },
        brand: {
          500: "#3E7BFA",
          600: "#2E63E0",
        },
        status: {
          valid: "#16A34A",
          due: "#D97706",
          expired: "#DC2626",
          none: "#6B7280",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
    },
  },
  plugins: [],
}

