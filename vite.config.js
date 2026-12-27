import { defineConfig } from 'vite'

export default defineConfig({
  server: { open: '/src/asteroid.html' },
  build: {
    rollupOptions: { input: 'src/asteroid.html' },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
})
