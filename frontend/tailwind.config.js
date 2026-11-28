/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Montserrat"', 'system-ui', 'sans-serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow-gold': 'glowGold 2s ease-in-out infinite alternate',
        'pop-in': 'popIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'flash-win': 'flashWin 0.6s ease-out',
      },
      keyframes: {
        glowGold: {
          '0%': { boxShadow: '0 0 15px rgba(250, 204, 21, 0.35), 0 0 30px rgba(250, 204, 21, 0.15)' },
          '100%': { boxShadow: '0 0 28px rgba(250, 204, 21, 0.7), 0 0 55px rgba(245, 158, 11, 0.35)' },
        },
        popIn: {
          '0%': { opacity: '0', transform: 'scale(0.92) translateY(10px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        flashWin: {
          '0%': { transform: 'scale(0.95)', filter: 'brightness(1.8)' },
          '100%': { transform: 'scale(1)', filter: 'brightness(1)' },
        },
      },
    },
  },
  plugins: [],
};
