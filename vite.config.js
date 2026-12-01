import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  // OBLIGATORIO: rutas relativas para despliegue en subcarpetas del servidor
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      // Dos páginas: el juego 3D (index.html) y la versión clásica 2D en Phaser (clasico.html).
      input: { main: resolve(import.meta.dirname, 'index.html'), clasico: resolve(import.meta.dirname, 'clasico.html') },
      // Excluye Phaser del bundle para usar la versión global cargada por CDN (solo la versión 2D)
      external: ['phaser'],
      output: { globals: { phaser: 'Phaser' } }
    }
  }
});
