import app from './app.js';

// Vercel Express entrypoint: re-exports the configured Express instance without
// binding a TCP port (apps/api/src/server.ts handles local app.listen).
export default app;
