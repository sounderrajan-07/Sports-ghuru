import { Router } from 'express';
import { FacilitiesController } from './facilities.controller.js';

const router = Router();
const controller = new FacilitiesController();

router.get('/', controller.getFacilities);
router.get('/:id', controller.getFacilityById);

export const facilityRoutes = router;

