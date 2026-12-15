/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1a1a1a',
        forest: '#0b5c3c',
        pine: '#0d6b45',
        pineBright: '#12855a',
        pineDeep: '#084530',
        berry: '#e11d2e',
        berryDeep: '#b81422',
        snow: '#ffffff',
        frost: '#f0f2f5',
        mist: '#e4e6eb',
        line: '#ced0d4',
        muted: '#65676b',
        gold: '#c4a035',
      },
      fontFamily: {
        display: ['"Fraunces"', 'Georgia', 'serif'],
        sans: ['"Nunito Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(0, 0, 0, 0.06)',
        card: '0 1px 2px rgba(0, 0, 0, 0.05)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scratchReveal: {
          '0%': { clipPath: 'inset(0 0 100% 0)' },
          '100%': { clipPath: 'inset(0 0 0 0)' },
        },
      },
      animation: {
        fadeUp: 'fadeUp 0.5s ease-out both',
        scratchReveal: 'scratchReveal 0.8s ease-out both',
      },
    },
  },
  plugins: [],
}
