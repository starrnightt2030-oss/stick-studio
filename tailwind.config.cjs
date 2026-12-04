/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
        display: ['"Readex Pro"', '"IBM Plex Sans Arabic"', 'sans-serif'],
      },
      colors: {
        bg: '#09090B', panel: '#0F0F12', card: '#111114', raised: '#16161A', hover: '#1C1C22',
        line: '#1F1F25', line2: '#2A2A32', fg: '#EDEDF0', muted: '#A1A1AA', dim: '#71717A',
        brand: { DEFAULT: '#F5A524', ink: '#18120A', soft: '#2A1F0B' },
        eng: { stick: '#F5A524', wb: '#5AB0FF', kin: '#FF6B9A', chart: '#4ADE80' },
      },
      borderRadius: { xl: '14px', '2xl': '18px' },
    },
  },
  plugins: [],
};
