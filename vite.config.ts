import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` gera um único dist/index.html com tudo embutido
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000 },
});
