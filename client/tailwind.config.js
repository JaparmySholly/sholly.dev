import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'Cambria', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        obsidian: {
          950: 'rgb(var(--bg-secondary-rgb) / <alpha-value>)',
          900: 'rgb(var(--bg-main-rgb) / <alpha-value>)',
          850: 'rgb(var(--bg-elevated-rgb) / <alpha-value>)',
          800: 'rgb(var(--bg-card-rgb) / <alpha-value>)',
          700: 'rgb(var(--border-subtle-rgb) / <alpha-value>)',
        },
        brand: {
          purple: '#873EFF',
          violet: '#873EFF',
          peach: '#FFA477',
          amber: '#FFA477',
        },
      },
      backgroundImage: {
        'cta-gradient': 'linear-gradient(90deg, #873EFF 0%, #A855F7 52%, #FFA477 100%)',
        'icon-gradient': 'linear-gradient(135deg, #6D28D9 0%, #873EFF 100%)',
      },
    },
  },
  plugins: [typography],
};
