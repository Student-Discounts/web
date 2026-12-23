import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const CONFIG_PATH = '/__telemetry/config';
const TRACES_PATH = '/__telemetry/v1/traces';

function browserTelemetry(): Plugin {
  return {
    name: 'browser-telemetry',
    configureServer(server) {
      const protocol = server.config.server.https ? 'https' : 'http';
      server.middlewares.use((request, response, next) => {
        if (request.url === CONFIG_PATH) {
          if (request.method !== 'GET') {
            response.writeHead(405, { Allow: 'GET' }).end();
            return;
          }
          response.writeHead(200, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
          }).end(JSON.stringify({ sampleRate: 1 }));
          return;
        }

        if (request.url === TRACES_PATH) {
          if (request.method !== 'POST') {
            response.writeHead(405, { Allow: 'POST' }).end();
            return;
          }
          if (request.headers.origin !== `${protocol}://${request.headers.host}`) {
            response.writeHead(403).end();
            return;
          }
        }
        next();
      });
    },
  };
}

// Порт 5173 разрешён в CORS шлюза и сервисов.
export default defineConfig(({ mode }) => {
  const enabled = loadEnv(mode, '.', 'VITE_').VITE_TELEMETRY_ENABLED === 'true';
  return {
    plugins: [react(), tailwindcss(), enabled && browserTelemetry()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5173,
      strictPort: true,
      proxy: enabled ? {
        [`^${TRACES_PATH}$`]: {
          target: 'http://127.0.0.1:14319',
          rewrite: () => '/v1/traces',
          changeOrigin: true,
          proxyTimeout: 3000,
          configure: (proxy) => proxy.on('proxyReq', (request) => {
            request.removeHeader('authorization');
            request.removeHeader('cookie');
          }),
        },
      } : undefined,
    },
  };
});
