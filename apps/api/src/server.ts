import { createApp } from './app.js';
import { config } from './config/index.js';

const app = createApp();

app.listen(config.port, () => {
  console.log(`===============================================`);
  console.log(`🚀 Sports Ghuru API Server running on port ${config.port}`);
  console.log(`📍 Environment: ${config.nodeEnv}`);
  console.log(`🌐 Allowed Origin: ${config.frontendUrl}`);
  console.log(`🩺 Health: http://localhost:${config.port}/api/v1/health`);
  console.log(`===============================================`);
});

