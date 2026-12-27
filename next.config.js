const path = require('path');

const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {
    '/api/recipes/{jobs,state,cron,telegram/webhook}': ['./node_modules/@sparticuz/chromium/bin/**'],
  },
  async rewrites() {
    return { beforeFiles: [{ source: '/alina-gift', destination: '/alina-gift-reveal.html' }, { source: '/alina-gift/files/Alina-Wizz-Gift.pdf', destination: '/api/alina-gift/download?kind=pdf' }, { source: '/alina-gift/files/Alina-Wizz-Gift.pkpass', destination: '/api/alina-gift/download?kind=wallet' }], afterFiles: [
      { source: '/panelka-game', destination: '/panelka-game/index.html' },
      { source: '/game', destination: '/game/index.html' },
      { source: '/game-v2', destination: '/game-v2/index.html' },
      { source: '/italy-2026', destination: '/italy-2026/index.html' },
      { source: '/italy-2026/food', destination: '/italy-2026/food.html' },
      { source: '/budget', destination: '/budget/index.html' },
      { source: '/budget/', destination: '/budget/index.html' },
      { source: '/main/lera', destination: '/main/lera/index.html' },
      { source: '/main/lera/', destination: '/main/lera/index.html' }
    ], fallback: [] };
  }
};
module.exports = nextConfig;
