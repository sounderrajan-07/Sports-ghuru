import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'sports-ghuru-dev-jwt-secret-chennai-2026',
  sessionExpiresIn: '7d',
  cookieSecret: process.env.COOKIE_SECRET || 'sports-ghuru-cookie-secret-chennai',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_sportsghuru_demo',
    keySecret: process.env.RAZORPAY_KEY_SECRET || 'demo_secret_key_sportsghuru',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || 'demo_webhook_secret',
  },
};

