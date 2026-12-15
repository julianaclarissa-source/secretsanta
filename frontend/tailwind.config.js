/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1c1917',
        forest: '#3d8f6e',
        pine: '#3d8f6e',
        pineBright: '#5aa888',
        pineDeep: '#2a6b52',
        mint: '#7cb89a',
        mintSoft: '#d8efe4',
        berry: '#e86a6a',
        berrySoft: '#f08a8a',
        berryDeep: '#c94f4f',
        cream: '#faf6f1',
        snow: '#fffdf9',
        frost: '#f3ebe3',
        mist: '#ebe2d8',
        line: '#e0d5c8',
        muted: '#6b6560',
        gold: '#c4a035',
      },
      fontFamily: {
        display: ['"Syne"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px rgba(28, 25, 23, 0.06)',
        card: '0 8px 28px rgba(28, 25, 23, 0.05)',
        depth: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 2px 0 rgba(0,0,0,0.08), 0 6px 16px rgba(0,0,0,0.08)',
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
        floaty: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-4px)' },
        },
      },
      animation: {
        fadeUp: 'fadeUp 0.5s ease-out both',
        scratchReveal: 'scratchReveal 0.8s ease-out both',
        floaty: 'floaty 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
