/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        // Between base and sm (640px): used by a few components for
        // "larger phones" layouts. Without this the xs: variants were dead.
        xs: '475px',
      },
      colors: {
        brand: {
          midnight: '#060B19',
          navy: '#0B152B',
          card: '#0F172A',
          elevated: '#17223B',
          dark: '#001F54',
          blue: '#1282A2',
          lightBlue: '#034078',
          accent: '#10B981',
          electric: '#2563EB',
          cyan: '#06B6D4',
          amber: '#F59E0B',
          coral: '#EF4444',
          purple: '#8B5CF6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
