import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build, defineConfig } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));

function recalltabExtensionPlugin() {
  let isBuild = false;

  return {
    name: 'recalltab-extension-bundle',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    async closeBundle() {
      if (!isBuild || process.env.RECALLTAB_SUBBUILD) {
        return;
      }

      process.env.RECALLTAB_SUBBUILD = '1';
      try {
        const distDir = resolve(__dirname, 'dist');
        if (!existsSync(distDir)) {
          mkdirSync(distDir, { recursive: true });
        }

        copyFileSync(
          resolve(__dirname, 'manifest.json'),
          resolve(distDir, 'manifest.json')
        );

        await build({
          configFile: false,
          publicDir: false,
          logLevel: 'warn',
          build: {
            outDir: distDir,
            emptyOutDir: false,
            minify: true,
            lib: {
              entry: resolve(__dirname, 'src/background/serviceWorker.js'),
              formats: ['iife'],
              name: 'RecallTabServiceWorker',
              fileName: () => 'serviceWorker.js',
            },
          },
        });

        await build({
          configFile: false,
          publicDir: false,
          logLevel: 'warn',
          build: {
            outDir: distDir,
            emptyOutDir: false,
            minify: true,
            lib: {
              entry: resolve(__dirname, 'src/content/content.js'),
              formats: ['iife'],
              name: 'RecallTabContentScript',
              fileName: () => 'content.js',
            },
          },
        });
      } finally {
        delete process.env.RECALLTAB_SUBBUILD;
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), recalltabExtensionPlugin()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        popup: resolve(__dirname, 'popup.html'),
        sidepanel: resolve(__dirname, 'sidepanel.html'),
      },
    },
  },
});
