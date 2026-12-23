import { Router } from 'express';
import { getPublicCurationPayload } from './curation.service.js';
import { getPublicSettingsPayload } from '../settings/settings.service.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const data = await getPublicCurationPayload();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const data = await getPublicSettingsPayload();
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export const curationRoutes = router;
