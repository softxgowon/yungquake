import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        parchment: '#C4BFAC',
        cherry: '#271118',
        mauve: '#68525C',
        alarm: '#FF5A1F',
        calm: '#3B6CFF',
      },
      boxShadow: {
        inset: 'inset 4px 4px 10px rgba(0,0,0,.55), inset -3px -3px 8px rgba(104,82,92,.35)',
      },
      keyframes: { ripple: { '0%': { transform: 'scale(0)', opacity: '.8' }, '100%': { transform: 'scale(1)', opacity: '0' } } },
      animation: { ripple: 'ripple var(--ripple-ms, 2400ms) ease-out forwards' },
    },
  },
} satisfies Config;
