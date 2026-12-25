/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4f9',
          100: '#e2ebf4',
          200: '#c5d8ea',
          300: '#99bedc',
          400: '#679eca',
          500: '#4380b6',
          600: '#32669b',
          700: '#27527e',
          800: '#1e3a5f', // Primary mockup navy
          900: '#142740',
          950: '#0c1827',
        },
        brand: {
          light: '#eaf2fd',
          primary: '#1e3a5f',
          accent: '#2563eb',
          soft: '#f8fafc',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
