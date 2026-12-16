import { ConfigsManager } from 'sborshik/utils';
import { defineLibViteConfig } from 'sborshik/vite';

export default defineLibViteConfig(ConfigsManager.create(), {
  build: {
    minify: 'terser',
    rollupOptions: {
      output: { freeze: false, generatedCode: { symbols: false } },
    },
  },
});
