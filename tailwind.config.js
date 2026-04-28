/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ['"JetBrains Mono"', '"Cascadia Code"', 'ui-monospace', 'monospace'],
        display: ['"Share Tech Mono"', 'monospace'],
      },
      colors: {
        scada: {
          bg:      '#0b0f14',
          panel:   '#111720',
          border:  '#1e2a38',
          dim:     '#2a3a4a',
          muted:   '#4a6070',
          text:    '#b8d0e0',
          bright:  '#e0eef8',
        },
        ok:    '#22c55e',
        warn:  '#f59e0b',
        alarm: '#ef4444',
        trip:  '#a855f7',
        blue:  '#38bdf8',
        teal:  '#2dd4bf',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4,0,0.6,1) infinite',
        'scan': 'scan 4s linear infinite',
        'blink': 'blink 1s step-start infinite',
        'slidein': 'slidein 0.4s ease-out',
      },
      keyframes: {
        scan: { '0%': {transform:'translateY(-100%)'}, '100%': {transform:'translateY(100vh)'} },
        blink: { '0%,100%': {opacity:1}, '50%': {opacity:0.1} },
        slidein: { '0%': {opacity:0, transform:'translateY(-8px)'}, '100%': {opacity:1, transform:'translateY(0)'} },
      },
    },
  },
  plugins: [],
}
