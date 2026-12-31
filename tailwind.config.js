/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 900:'#070F26', 800:'#0B1B3A', 700:'#102A56', 600:'#163A73' },
        ink: '#0B1220',
        brand: { 500:'#2563EB', 600:'#1D4ED8' },
        violet: { 500:'#7C3AED' },
        cyan: { 400:'#22D3EE' },
      },
      fontFamily: {
        sans: ['Inter','Cairo','system-ui','sans-serif'],
        ar: ['Cairo','Inter','system-ui','sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.06), 0 1px 3px rgba(16,24,40,.1)',
        lift: '0 12px 32px -12px rgba(11,27,58,.35)',
      },
    },
  },
  plugins: [],
}
