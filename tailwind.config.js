/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#EEF5F1',
          100: '#D6E7DD',
          200: '#AED0BD',
          300: '#7FB498',
          400: '#529674',
          500: '#2E7D5B',
          600: '#215F44',
          700: '#184A35',
          800: '#143D2B',
          900: '#0D291D',
          950: '#071811',
        },
        cream: {
          50: '#FDFCF9',
          100: '#FAF7F0',
          200: '#F3EDE0',
          300: '#E7DEC9',
          400: '#D8C9AA',
        },
        charcoal: {
          DEFAULT: '#1F2421',
          muted: '#525B56',
          light: '#76807A',
        },
        gold: {
          DEFAULT: '#C59B4E',
          light: '#F5ECD8',
        },
      },
      fontFamily: {
        display: ['"Fraunces"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(20, 61, 43, 0.06), 0 1px 4px -1px rgba(20, 61, 43, 0.04)',
        elevated: '0 12px 32px -4px rgba(20, 61, 43, 0.12), 0 4px 12px -2px rgba(20, 61, 43, 0.06)',
      },
    },
  },
  plugins: [],
};
