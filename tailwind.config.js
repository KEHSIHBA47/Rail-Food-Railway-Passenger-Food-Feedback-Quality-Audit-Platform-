/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#eef3fb',
          100: '#d6e1f3',
          200: '#adc3e7',
          300: '#7c9dd6',
          400: '#4d74bf',
          500: '#2f56a3',
          600: '#224285',
          700: '#1b346b',
          800: '#152852',
          900: '#0f1d3d',
          950: '#0a1429',
        },
        rail: {
          red: '#c8102e',
          amber: '#f2a900',
          green: '#1e8e3e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(15, 29, 61, 0.08), 0 1px 2px rgba(15, 29, 61, 0.04)',
      },
    },
  },
  plugins: [],
};
