/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9f4',
          100: '#daf1e3',
          600: '#1b5e3a',
          700: '#154b2e',
          800: '#103b24',
        },
      },
    },
  },
  plugins: [],
};
