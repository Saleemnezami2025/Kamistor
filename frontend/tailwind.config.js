/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx,js,jsx}"],
  theme: {
  	extend: {
  		fontFamily: {
  			display: ['"Cormorant Garamond"', 'Georgia', 'serif'],
  			script: ['"Pinyon Script"', '"Cormorant Garamond"', 'cursive'],
  			sans: ['Manrope', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif']
  		},
  		borderRadius: {
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
  		colors: {
  			// Pink text/buttons use the brand pink, which is dark enough to read on white and cream (WCAG AA)
  			pink: {
  				600: '#C2185B',
  				700: '#AD1457'
  			},
  			// Kamistor house colours: the original "Elegance in Pink" brand pinks, deep berry, gold
  			ink: {
  				DEFAULT: '#2B1420',
  				soft: '#5E4352',
  				muted: '#76606D'
  			},
  			cream: {
  				DEFAULT: '#FFF9FB',
  				deep: '#FCEAF1'
  			},
  			blush: '#FCE4EC',
  			night: '#4A0D26',
  			pomegranate: '#C2185B',
  			lapis: '#8E6A2C',
  			saffron: '#C9A253',
  			rose: {
  				50: '#FFF0F5',
  				100: '#FCE4EC',
  				200: '#F8BBD0',
  				300: '#F48FB1',
  				400: '#EC5F92',
  				500: '#E91E63',
  				600: '#C2185B',
  				700: '#9C1149',
  				800: '#6E0C34',
  				900: '#4A0D26'
  			},
  			gold: {
  				DEFAULT: '#B8893B',
  				dark: '#8E6A2C',
  				light: '#E6CF9A'
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		keyframes: {
  			marquee: {
  				from: { transform: 'translateX(0)' },
  				to: { transform: 'translateX(-50%)' }
  			},
  			'spin-slow': {
  				to: { transform: 'rotate(360deg)' }
  			},
  			drive: {
  				from: { left: '-260px' },
  				to: { left: '100%' }
  			},
  			bob: {
  				'0%, 100%': { transform: 'translateY(0)' },
  				'50%': { transform: 'translateY(-1.5px)' }
  			},
  			rise: {
  				from: { opacity: '0', transform: 'translateY(18px)' },
  				to: { opacity: '1', transform: 'translateY(0)' }
  			},
  			unveil: {
  				from: { clipPath: 'inset(0 0 100% 0)' },
  				to: { clipPath: 'inset(0 0 0% 0)' }
  			},
  			'stage-pulse': {
  				'0%, 100%': { boxShadow: '0 0 0 0 rgba(217,162,59,0.55)' },
  				'50%': { boxShadow: '0 0 0 6px rgba(217,162,59,0)' }
  			},
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			marquee: 'marquee 40s linear infinite',
  			'spin-slow': 'spin-slow 24s linear infinite',
  			drive: 'drive 14s linear infinite',
  			bob: 'bob 0.45s ease-in-out infinite',
  			rise: 'rise 0.9s cubic-bezier(0.22,1,0.36,1) both',
  			unveil: 'unveil 1.3s cubic-bezier(0.65,0,0.35,1) both',
  			'stage-pulse': 'stage-pulse 2s ease-in-out infinite',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
}