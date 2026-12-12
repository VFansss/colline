import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { paraglideVitePlugin } from '@inlang/paraglide-js';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string };

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';
  return {
    base: './',
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    plugins: [
      paraglideVitePlugin({
        project: './project.inlang',
        outdir: './src/paraglide',
        emitTsDeclarations: true,
        strategy: ['localStorage', 'preferredLanguage', 'baseLocale'],
        isServer: 'false',
      }),
      svelte(),
      ...(isStandalone ? [viteSingleFile()] : [{
        name: 'colline-social-preview',
        apply: 'build' as const,
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'social-preview.png',
            source: readFileSync(new URL('./media/screenshots/screenshot-1.png', import.meta.url)),
          });
        },
      }]),
    ],
    build: {
      outDir: isStandalone ? 'dist/web-standalone' : 'dist/web-site',
      emptyOutDir: true,
    },
  };
});
