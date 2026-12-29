import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Vite 8 production build for GitHub Pages (multi-chunk SPA, no singlefile/iframe overhead).
 * Base path defaults to '/worksense-command/' and can be overridden via VITE_BASE_PATH.
 */
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/worksense-command/',
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    minify: 'terser',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    terserOptions: {
      compress: {
        passes: 2,
        drop_console: true
      },
      format: {
        comments: false,
        ascii_only: true
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts')) return 'vendor-recharts';
          if (id.includes('node_modules/@radix-ui')) return 'vendor-radix';
          if (id.includes('node_modules/@hugeicons')) return 'vendor-icons';
          if (id.includes('node_modules/react')) return 'vendor-react';
          return undefined;
        }
      }
    }
  }
});
