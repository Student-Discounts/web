import RadiusPicker from './components/RadiusPicker';
import ResultsMap from './components/ResultsMap';
import PlacePage from './pages/PlacePage';
import SearchPage from './pages/SearchPage';
import { loadEnv, type ViteDevServer } from 'vite';

const { HEADLESS = 'true' } = loadEnv('e2e', process.cwd(), 'HEADLESS');
if (HEADLESS !== 'true' && HEADLESS !== 'false') {
  throw new Error('HEADLESS должен быть true или false');
}
const port = 5174;
let server: ViteDevServer | undefined;

export const config = {
  name: 'student-discounts',
  noGlobals: true,
  tests: './e2e/scenarios/**/*.e2e.ts',
  output: './test-results',
  require: ['tsx/esm'],
  helpers: {
    Playwright: {
      url: 'http://localhost:' + port,
      browser: 'chromium',
      chromium: { channel: process.env.PLAYWRIGHT_CHANNEL },
      show: HEADLESS === 'false',
      restart: 'context',
      waitForTimeout: 5000,
      waitForAction: 0,
    },
  },
  include: {
    searchPage: SearchPage,
    placePage: PlacePage,
    resultsMap: ResultsMap,
    radiusPicker: RadiusPicker,
  },
  plugins: { screenshot: { enabled: true, on: 'fail' } },
  async bootstrap() {
    const { createServer } = await import('vite');
    server = await createServer({
      envDir: false,
      define: {
        'import.meta.env.VITE_YANDEX_MAPS_API_KEY': JSON.stringify('codecept-placeholder'),
        'import.meta.env.VITE_API_BASE_URL': JSON.stringify(''),
      },
      cacheDir: 'node_modules/.vite-e2e',
      server: { port, strictPort: true },
    });
    await server.listen();
  },
  async teardown() {
    await server?.close();
  },
} satisfies CodeceptJS.MainConfig;
