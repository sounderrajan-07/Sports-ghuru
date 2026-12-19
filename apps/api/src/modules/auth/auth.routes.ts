import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter, authAccountLimiter } from '../../middleware/rateLimit.js';

const router = Router();
const controller = new AuthController();

// Credential endpoints are the highest-value target (password spraying, brute
// force, credential stuffing). Two independent limits apply: per-IP and
// per-account, so neither proxy rotation nor a single bad host bypasses them.
router.post('/register', authLimiter, controller.register);
router.post('/login', authLimiter, authAccountLimiter, controller.login);
router.post('/admin-login', authLimiter, authAccountLimiter, controller.adminLogin);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);

export const authRoutes = router;
