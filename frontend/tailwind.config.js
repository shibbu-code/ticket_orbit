/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#06101F',
          900: '#0A192F',
          800: '#112240',
          700: '#1B3358',
        },
        royal: {
          700: '#1E40AF',
          600: '#1D4ED8',
          500: '#2563EB',
          400: '#3B82F6',
          100: '#DBEAFE',
          50: '#EFF6FF',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(10, 25, 47, 0.06), 0 8px 24px -4px rgba(10, 25, 47, 0.06)',
        elevated: '0 12px 32px -8px rgba(10, 25, 47, 0.14)',
      },
    },
  },
  plugins: [],
};
