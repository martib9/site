const path = require('path');

const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ['@sparticuz/chromium', 'puppeteer-core'],
  outputFileTracingIncludes: {
    '/api/recipes/{jobs,state,cron,telegram/webhook}': ['./node_modules/@sparticuz/chromium/bin/**'],
  },
  async rewrites() {
    return [
      { source: '/game', destination: '/game/index.html' },
      { source: '/game-v2', destination: '/game-v2/index.html' },
      { source: '/italy-2026', destination: '/italy-2026/index.html' },
      { source: '/budget', destination: '/budget/index.html' },
      { source: '/budget/', destination: '/budget/index.html' },
      { source: '/main/lera', destination: '/main/lera/index.html' },
      { source: '/main/lera/', destination: '/main/lera/index.html' }
    ];
  }
};
module.exports = nextConfig;
