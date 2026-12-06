/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,jsx}'],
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
          cream: '#fbf7ef',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'var(--font-inter)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-inter)', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-up': 'fade-up 0.5s ease-out both',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 29, 61, 0.05), 0 1px 3px rgba(15, 29, 61, 0.06)',
        lift: '0 12px 32px -12px rgba(15, 29, 61, 0.22), 0 2px 6px rgba(15, 29, 61, 0.06)',
        glow: '0 8px 24px -8px rgba(242, 169, 0, 0.55)',
      },
    },
  },
  plugins: [],
};
