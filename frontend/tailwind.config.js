/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#14110f',
        forest: '#1f6b4a',
        pine: '#1f6b4a',
        pineBright: '#2d8a5f',
        pineDeep: '#154d36',
        mint: '#3d8f6e',
        mintSoft: '#e4f2eb',
        berry: '#9f1239',
        berrySoft: '#be123c',
        berryDeep: '#7f0d2c',
        cream: '#f6f1ec',
        snow: '#fffcf8',
        frost: '#efe6dc',
        mist: '#e5dbd0',
        line: '#d6caba',
        muted: '#5c564f',
        gold: '#a8892e',
      },
      fontFamily: {
        display: ['"Syne"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 12px 32px rgba(20, 17, 15, 0.07)',
        card: '0 10px 28px rgba(20, 17, 15, 0.06)',
        depth:
          'inset 0 1px 0 rgba(255,255,255,0.35), 0 2px 0 rgba(0,0,0,0.1), 0 8px 18px rgba(0,0,0,0.1)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scratchReveal: {
          '0%': { clipPath: 'inset(0 0 100% 0)' },
          '100%': { clipPath: 'inset(0 0 0 0)' },
        },
      },
      animation: {
        fadeUp: 'fadeUp 0.22s cubic-bezier(0.22, 1, 0.36, 1) both',
        scratchReveal: 'scratchReveal 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
