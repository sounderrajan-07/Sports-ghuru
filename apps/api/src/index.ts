import { createApp } from './app.js';

// Vercel Express entrypoint: exports the configured Express instance without
// binding a TCP port (apps/api/src/server.ts handles local app.listen).
const app = createApp();

export default app;
