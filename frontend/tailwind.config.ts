import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      screens: {
        xs: "480px"
      },
      colors: {
        brand: {
          50: "#eef8ff",
          500: "#0066b3",
          700: "#004677"
        }
      },
      spacing: {
        "4.5": "1.125rem"
      }
    }
  },
  plugins: []
} satisfies Config;
