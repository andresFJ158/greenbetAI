/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'greenbet-primary': '#00E05A',
        'greenbet-secondary': '#00B341',
        'greenbet-dark': '#1B1F16',
        'bg-base': '#0A0E0C',
        'bg-surface': '#111515',
        'bg-elevated': '#1A1E1C',
        'bg-muted': '#202622',
        'border-subtle': 'rgba(0, 224, 90, 0.08)',
        'border-default': 'rgba(0, 224, 90, 0.15)',
        'border-strong': 'rgba(0, 224, 90, 0.30)',
        'text-primary': '#FFFFFF',
        'text-secondary': '#B0B8B0',
        'text-tertiary': '#5A6260',
        'color-success': '#00E05A',
        'color-warning': '#FFB300',
        'color-danger': '#FF5252',
        'color-info': '#00E0FF',
      },
      fontFamily: {
        display: ['Orbitron', 'monospace'],
        body: ['Inter', 'sans-serif'],
        mono: ['Orbitron', 'monospace'],
      },
      boxShadow: {
        'glow-sm': '0 0 12px rgba(0, 224, 90, 0.08)',
        'glow-md': '0 0 24px rgba(0, 224, 90, 0.12)',
        'glow-lg': '0 0 40px rgba(0, 224, 90, 0.15)',
      },
    },
  },
  plugins: [],
}
