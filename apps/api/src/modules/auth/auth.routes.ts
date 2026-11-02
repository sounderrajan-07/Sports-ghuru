import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const controller = new AuthController();

router.post('/register', controller.register);
router.post('/login', controller.login);
router.post('/admin-login', controller.adminLogin);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);

export const authRoutes = router;

