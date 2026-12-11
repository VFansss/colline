import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { paraglideVitePlugin } from '@inlang/paraglide-js';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';
  return {
    base: './',
    plugins: [
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/paraglide',
        emitTsDeclarations: true,
        strategy: ['localStorage', 'preferredLanguage', 'baseLocale'],
        isServer: 'false',
      }),
      svelte(),
      ...(isStandalone ? [viteSingleFile()] : []),
    ],
    build: {
      outDir: isStandalone ? 'dist/web-standalone' : 'dist/web-site',
      emptyOutDir: true,
    },
  };
});
