import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isStandalone = mode === 'standalone';
  return {
    base: './',
    plugins: isStandalone ? [svelte(), viteSingleFile()] : [svelte()],
    build: {
      outDir: isStandalone ? 'dist/web-standalone' : 'dist/web-site',
      emptyOutDir: true,
    },
  };
});
