import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

/**
 * Bibliotecas em chunks próprios: mudam pouco, então ficam no cache do
 * navegador entre um deploy e outro. xlsx e motion só baixam quando uma tela
 * que usa é aberta.
 */
const VENDOR_CHUNKS: [chunk: string, packages: string[]][] = [
  ['vendor-react', ['react', 'react-dom', 'scheduler', 'react-router', 'react-router-dom', 'cookie', 'set-cookie-parser']],
  ['vendor-motion', ['motion', 'framer-motion', 'motion-dom', 'motion-utils']],
  ['vendor-icons', ['lucide-react']],
  ['vendor-xlsx', ['xlsx']],
];

function vendorChunk(id: string): string | undefined {
  const match = /node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/.exec(id.replaceAll('\\', '/'));
  if (!match) return undefined;
  const pkg = match[1];
  return VENDOR_CHUNKS.find(([, packages]) => packages.includes(pkg))?.[0];
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: vendorChunk,
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      watch: {
        usePolling: process.env.CHOKIDAR_USEPOLLING === 'true',
      },
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY || 'http://localhost:4000',
          changeOrigin: true,
          secure: false,
        },
        '/status': {
          target: env.VITE_API_PROXY || 'http://localhost:4000',
          changeOrigin: true,
          secure: false,
        },
      },
      // HMR desabilitado no AI Studio via DISABLE_HMR
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
