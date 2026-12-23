import { Router } from 'express';
import { ScorersController } from './scorers.controller.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
const controller = new ScorersController();

router.get('/listings', controller.listListings);
router.get('/listings/:listingId/ratings', controller.listRatings);
router.post('/listings', requireAuth, controller.upsertMyListing);
router.get('/my-listings', requireAuth, controller.getMyListings);
router.patch('/listings/:id', requireAuth, controller.setAvailability);
router.post('/listings/:listingId/bookings', requireAuth, controller.createBooking);
router.post('/listings/:listingId/ratings', requireAuth, controller.rateListing);
router.get('/my-bookings', requireAuth, controller.getMyBookings);
router.get('/my-earnings', requireAuth, controller.getMyEarnings);
router.patch('/bookings/:bookingId/status', requireAuth, controller.updateBookingStatus);

export const scorerRoutes = router;
