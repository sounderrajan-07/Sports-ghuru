import { createApp } from './app.js';
import { config } from './config/index.js';
import { prisma } from './utils/prisma.js';

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`===============================================`);
  console.log(`🚀 Sports Ghuru API Server running on port ${config.port}`);
  console.log(`📍 Environment: ${config.nodeEnv}`);
  console.log(`🌐 Allowed Origin: ${config.frontendUrl}`);
  console.log(`💳 Payments mode: ${config.paymentsMode}`);
  console.log(`🩺 Health: http://localhost:${config.port}/api/v1/health`);
  console.log(`===============================================`);

  // Misconfiguration warning: behind a load balancer/CDN without trust proxy,
  // every request appears to come from the proxy address, so a single user can
  // exhaust the shared rate-limit budget for everyone.
  if (config.isProduction && !config.trustProxy) {
    console.warn(
      '[SECURITY] TRUST_PROXY is not enabled. If this API runs behind a proxy/CDN, set TRUST_PROXY=true so rate limiting uses real client IPs.'
    );
  }
});

/** Graceful shutdown so in-flight requests and DB connections close cleanly. */
async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
  // Don't hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
