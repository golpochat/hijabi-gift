import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'rgb(var(--mf-ink, 46 24 74) / <alpha-value>)',
        cream: 'rgb(var(--mf-cream, 246 238 251) / <alpha-value>)',
        clay: '#5e2c8f',
        moss: '#3f4a3c',
        primary: 'rgb(var(--mf-primary) / <alpha-value>)',
        secondary: 'rgb(var(--mf-secondary) / <alpha-value>)',
        accent: 'rgb(var(--mf-accent) / <alpha-value>)',
        surface: 'rgb(var(--mf-surface) / <alpha-value>)',
        sidebar: 'rgb(var(--mf-sidebar) / <alpha-value>)',
        'sidebar-fg': 'rgb(var(--mf-sidebar-fg) / <alpha-value>)',
      },
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
