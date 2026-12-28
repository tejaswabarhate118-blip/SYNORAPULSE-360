/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        campus: {
          50: '#F4F7FA',
          100: '#E8EEF4',
          200: '#CBD6E2',
          300: '#9FB3C8',
          400: '#6B85A0',
          500: '#3E5C7B',
          600: '#274363',
          700: '#1B3452',
          800: '#13294B',
          900: '#0C1B33',
        },
        tealaccent: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
