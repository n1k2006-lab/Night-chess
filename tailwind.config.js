/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./www/index.html', './www/js/app.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
