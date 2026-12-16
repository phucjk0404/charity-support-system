/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#F1F6F4',
          100: '#DCE9E3',
          200: '#B8D4C8',
          300: '#8AB5A4',
          400: '#558E7A',
          500: '#2A6A55',
          600: '#174A3A',
          700: '#10382C',
          800: '#0D2D23',
          900: '#0A231B',
          950: '#061712',
        },
        cta: {
          50: '#FCF3EE',
          100: '#F6E1D6',
          200: '#ECC2AC',
          500: '#C65D32',
          600: '#A94B25',
          700: '#8C3C1D',
        },
        canvas: '#FAF9F6',
        surface: '#FFFFFF',
        subtle: '#F3F2EC',
        ink: '#202722',
        muted: '#606B65',
        line: '#E5E7E2',
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        editorial: ['"Lora"', 'Georgia', 'serif'],
      },
      maxWidth: {
        container: '1240px',
      },
    },
  },
  plugins: [],
};
