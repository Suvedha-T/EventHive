/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          navy: '#0F172A',
          indigo: '#1E1B4B',
          primary: '#4338CA',
          accent: '#6366F1',
          violet: '#7C3AED',
        },
      },
    },
  },
  plugins: [],
};
