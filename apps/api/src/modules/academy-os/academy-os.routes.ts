import { Router } from 'express';
import { AcademyOsController } from './academy-os.controller.js';
import { requireAuth, requireAcademyOwnerOrStaff } from '../../middleware/auth.js';

const router = Router();
const controller = new AcademyOsController();

router.use(requireAuth);

router.get('/:academyId/overview', requireAcademyOwnerOrStaff, controller.getOverview);
router.get('/:academyId/roi', requireAcademyOwnerOrStaff, controller.getRoi);
router.get('/:academyId/branches', requireAcademyOwnerOrStaff, controller.getBranches);
router.post('/:academyId/branches', requireAcademyOwnerOrStaff, controller.createBranch);

router.get('/:academyId/batches', requireAcademyOwnerOrStaff, controller.getBatches);
router.post('/:academyId/batches', requireAcademyOwnerOrStaff, controller.createBatch);

router.get('/:academyId/students', requireAcademyOwnerOrStaff, controller.getStudents);
router.post('/:academyId/students', requireAcademyOwnerOrStaff, controller.createStudent);
router.patch('/:academyId/students/:studentId', requireAcademyOwnerOrStaff, controller.updateStudent);

router.get('/:academyId/attendance', requireAcademyOwnerOrStaff, controller.getAttendance);
router.post('/:academyId/attendance', requireAcademyOwnerOrStaff, controller.markAttendance);

router.get('/:academyId/invoices', requireAcademyOwnerOrStaff, controller.getInvoices);
router.post('/:academyId/invoices', requireAcademyOwnerOrStaff, controller.createInvoice);
router.post('/:academyId/invoices/:invoiceId/pay', requireAcademyOwnerOrStaff, controller.recordInvoicePayment);

export const academyOsRoutes = router;
