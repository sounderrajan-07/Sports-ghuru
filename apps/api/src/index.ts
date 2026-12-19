import app from './app.js';

// Vercel Express entrypoint: export the Express function directly via module.exports
// so Node ESM dynamic import() resolves `mod.default` to the `app` function rather
// than `{ __esModule: true, default: app }`.
module.exports = app;
