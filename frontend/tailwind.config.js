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
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 6px 20px rgba(20, 17, 15, 0.06)',
        card: '0 4px 14px rgba(20, 17, 15, 0.05)',
        depth: 'inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(20, 17, 15, 0.08)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scratchReveal: {
          '0%': { clipPath: 'inset(0 0 100% 0)' },
          '100%': { clipPath: 'inset(0 0 0 0)' },
        },
      },
      animation: {
        fadeUp: 'fadeUp 0.18s ease-out both',
        scratchReveal: 'scratchReveal 0.28s ease-out both',
      },
    },
  },
  plugins: [],
}
