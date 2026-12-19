/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        indigo: '#170C2B', // Expedition ink - headings, primary text, nav
        signal: '#E6177C', // Expedition magenta - CTAs, links, accents, hover states
        teal: '#087A93',   // Expedition teal - secondary accent, dividers, tags
        ink: '#170C2B',    // Expedition ink - body text
        paper: '#F3E8CF',  // Expedition paper - primary background
      },
      fontFamily: {
        heading: ['"BBH Bogle"', '"BBH Sans Bogle"', 'sans-serif'],
        body: ['"Lexend Exa"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
