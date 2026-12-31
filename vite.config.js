import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

// A raiz do Vite é `src/`: a página, os scripts e `src/assets/` ficam lado a lado
// e os caminhos no HTML e no código são relativos a `src/` (ex.: ./assets/img/x.png).
// O build sai em `dist/` na raiz do projeto.
const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root: 'src',
  server: { open: '/asteroid.html' },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: { input: 'src/asteroid.html' },
  },
  test: {
    root: projectRoot,
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
})
