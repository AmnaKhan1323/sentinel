import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        sentinel: {
          bg: '#0a0e1a',
          surface: '#111827',
          card: '#1a2332',
          border: '#1f2937',
          'border-light': '#374151',
          text: '#e5e7eb',
          'text-muted': '#9ca3af',
          'text-dim': '#6b7280',
          accent: '#3b82f6',
          'accent-hover': '#2563eb',
        },
        status: {
          healthy: '#22c55e',
          'healthy-bg': 'rgba(34, 197, 94, 0.1)',
          degraded: '#eab308',
          'degraded-bg': 'rgba(234, 179, 8, 0.1)',
          down: '#ef4444',
          'down-bg': 'rgba(239, 68, 68, 0.1)',
          unknown: '#6b7280',
        },
        severity: {
          critical: '#ef4444',
          'critical-bg': 'rgba(239, 68, 68, 0.1)',
          warning: '#f59e0b',
          'warning-bg': 'rgba(245, 158, 11, 0.1)',
          info: '#3b82f6',
          'info-bg': 'rgba(59, 130, 246, 0.1)',
        },
        chart: {
          p50: '#22c55e',
          p95: '#f59e0b',
          p99: '#ef4444',
          throughput: '#8b5cf6',
          area: 'rgba(59, 130, 246, 0.15)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-dot': 'pulseDot 2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in-right': 'slideInRight 0.3s ease-out',
        'counter': 'counter 0.6s ease-out',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        pulseDot: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.5', transform: 'scale(1.5)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        counter: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glow: {
          '0%': { boxShadow: '0 0 5px rgba(59,130,246,0.2)' },
          '100%': { boxShadow: '0 0 20px rgba(59,130,246,0.4)' },
        },
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};

export default config;
