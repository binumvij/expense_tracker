/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                primary: {
                    DEFAULT: '#7c3aed',
                    light: '#a78bfa',
                    dark: '#5b21b6',
                },
                accent: {
                    DEFAULT: '#06b6d4',
                    light: '#22d3ee',
                },
                surface: {
                    DEFAULT: '#0a0a0f',
                    elevated: '#12121a',
                    card: '#1a1a24',
                },
                border: 'rgba(255, 255, 255, 0.08)',
                text: {
                    primary: '#f5f5f7',
                    secondary: '#a1a1aa',
                    muted: '#71717a',
                }
            },
            animation: {
                'fade-in': 'fadeIn 0.3s ease-out forwards',
                'slide-up': 'slideUp 0.35s ease-out forwards',
                'slide-down': 'slideDown 0.35s ease-out forwards',
                'scale-in': 'scaleIn 0.25s ease-out forwards',
                'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
                'shimmer': 'shimmer 1.5s infinite',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0', transform: 'translateY(8px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                slideUp: {
                    '0%': { opacity: '0', transform: 'translateY(16px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                slideDown: {
                    '0%': { opacity: '0', transform: 'translateY(-16px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                scaleIn: {
                    '0%': { opacity: '0', transform: 'scale(0.95)' },
                    '100%': { opacity: '1', transform: 'scale(1)' },
                },
                pulseGlow: {
                    '0%, 100%': { boxShadow: '0 0 20px rgba(124, 58, 237, 0.3)' },
                    '50%': { boxShadow: '0 0 40px rgba(124, 58, 237, 0.5)' },
                },
                shimmer: {
                    '0%': { backgroundPosition: '-200% 0' },
                    '100%': { backgroundPosition: '200% 0' },
                },
            },
            borderRadius: {
                '2xl': '1rem',
                '3xl': '1.5rem',
            },
            backdropBlur: {
                '2xl': '40px',
                '3xl': '64px',
            },
        },
    },
    plugins: [],
}
