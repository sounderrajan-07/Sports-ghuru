import { Router } from 'express';
import { AdminController } from './admin.controller.js';
import { requireAuth, requireRoles } from '../../middleware/auth.js';

const router = Router();
const controller = new AdminController();

// Authenticate all admin endpoints first; granular role checks below ensure
// EDITOR can manage Articles CMS only, while SUPER_ADMIN & SPORTS_ADMIN
// control the rest of the platform.
router.use(requireAuth);

const requireFullAdmin = requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN');
const requireReadAdmin = requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'VIEWER');
const requireArticleEditor = requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'EDITOR');
const requireModerator = requireRoles('SUPER_ADMIN', 'SPORTS_ADMIN', 'MODERATOR');

router.get('/stats', requireFullAdmin, controller.getDashboardStats);
router.get('/command-center', requireModerator, controller.getCommandCenter);
router.get('/growth-trust', requireModerator, controller.getGrowthAndTrustCentre);
router.get('/search', requireFullAdmin, controller.globalSearch);

// Unified Verification, Moderation & Dispute Queues (Phase 4)
router.get('/queues', requireModerator, controller.getVerificationQueues);
router.post('/queues/coach/:id/decide', requireModerator, controller.decideCoachVerification);
router.post('/queues/official/:id/decide', requireModerator, controller.decideOfficialVerification);
router.post('/queues/scorer/:id/decide', requireModerator, controller.decideScorerVerification);
router.post('/queues/reports', requireModerator, controller.createContentReport);
router.patch('/queues/reports/:id/resolve', requireModerator, controller.resolveContentReport);
router.post('/queues/matches/:id/resolve-dispute', requireModerator, controller.resolveMatchDispute);

// Academies
router.get('/academies/pending', requireModerator, controller.getPendingAcademies);
router.get('/academies/all', requireFullAdmin, controller.getAllAcademies);
router.post('/academies/:id/verify', requireModerator, controller.verifyAcademy);
router.post('/academies/:id/reject', requireModerator, controller.rejectAcademy);
router.post('/academies/:id/request-changes', requireModerator, controller.requestAcademyChanges);
router.patch('/academies/:id/featured', requireFullAdmin, controller.toggleFeaturedAcademy);

// Users
router.get('/users', requireFullAdmin, controller.getUsers);
router.patch('/users/:id/status', requireFullAdmin, controller.updateUserStatus);
router.patch('/users/:id/role', requireFullAdmin, controller.updateUserRole);

// Articles / News CMS (SUPER_ADMIN, SPORTS_ADMIN, EDITOR)
router.get('/articles/link-options', requireArticleEditor, controller.getArticleLinkOptions);
router.get('/media', requireArticleEditor, controller.getMediaAssets);
router.post('/media', requireArticleEditor, controller.createMediaAsset);
router.delete('/media/:id', requireArticleEditor, controller.deleteMediaAsset);
router.get('/news', requireArticleEditor, controller.getNews);
router.post('/news', requireArticleEditor, controller.createNews);
router.post('/news/bulk', requireArticleEditor, controller.bulkNewsAction);
router.patch('/news/featured-order', requireArticleEditor, controller.updateFeaturedOrder);
router.patch('/news/:id', requireArticleEditor, controller.updateNews);
router.patch('/news/:id/workflow', requireArticleEditor, controller.transitionNewsWorkflow);
router.patch('/news/:id/tamil-approve', requireArticleEditor, controller.approveNewsTamil);
router.post('/news/:id/duplicate', requireArticleEditor, controller.duplicateNews);
router.get('/news/:id/revisions', requireArticleEditor, controller.getNewsRevisions);
router.post('/news/:id/revisions/:revId/restore', requireArticleEditor, controller.restoreNewsRevision);
router.delete('/news/:id', requireArticleEditor, controller.deleteNews);

// Events & Competitions Management
router.get('/events', requireFullAdmin, controller.getEvents);
router.post('/events', requireFullAdmin, controller.createEvent);
router.patch('/events/:id', requireFullAdmin, controller.updateEvent);
router.delete('/events/:id', requireFullAdmin, controller.deleteEvent);

// Live Scores Management
router.get('/scores', requireFullAdmin, controller.getMatches);
router.post('/scores', requireFullAdmin, controller.createMatch);
router.patch('/scores/:id', requireFullAdmin, controller.updateMatch);
router.delete('/scores/:id', requireFullAdmin, controller.deleteMatch);

// Athletes & Verification Claims
router.get('/athletes', requireFullAdmin, controller.getAthletes);
router.patch('/athletes/:id/verify', requireFullAdmin, controller.verifyAthlete);
router.patch('/athletes/:id/visibility', requireFullAdmin, controller.toggleAthleteVisibility);
router.get('/athlete-claims', requireModerator, controller.getAthleteClaims);
router.patch('/athlete-claims/:id', requireModerator, controller.resolveAthleteClaim);

// Coaches & Tournaments
router.get('/coaches', requireModerator, controller.getCoaches);
router.patch('/coaches/:id/verify', requireModerator, controller.verifyCoach);
router.get('/tournaments', requireFullAdmin, controller.getTournaments);
router.patch('/tournaments/:id/status', requireFullAdmin, controller.updateTournamentStatus);
router.patch('/tournaments/:id/moderate', requireFullAdmin, controller.moderateTournament);
router.delete('/tournaments/:id', requireFullAdmin, controller.deleteTournament);
router.get('/tournament-media', requireFullAdmin, controller.getTournamentMedia);
router.patch('/users/:id/verify-roles', requireFullAdmin, controller.verifyUserRoles);

// Trial Bookings Governance
router.get('/trials', requireFullAdmin, controller.getTrialBookings);
router.patch('/trials/:id/archive', requireFullAdmin, controller.archiveTrialBooking);
router.delete('/trials/:id', requireFullAdmin, controller.deleteTrialBooking);

// Phase 5: Unified Entity Management (Create, Full Profile, Edit, Status/Verify/Feature/Suspend, CSV, Sensitive PII Audit)
router.get('/entities/:type', requireReadAdmin, controller.listEntities);
router.get('/entities/:type/:id', requireReadAdmin, controller.getEntityDetail);
router.get('/entities/:type/:id/sensitive', requireFullAdmin, controller.revealEntitySensitiveData);
router.post('/entities/:type', requireFullAdmin, controller.createEntity);
router.patch('/entities/:type/:id', requireFullAdmin, controller.updateEntity);
router.patch('/entities/:type/:id/status', requireFullAdmin, controller.changeEntityStatus);
router.post('/users/:id/reset-password', requireFullAdmin, controller.triggerUserPasswordReset);

// Phase 6: Homepage Curation, Banners, Featured Picks, Live Ticker & Master Data
router.get('/curation', requireFullAdmin, controller.getAdminCuration);
router.put('/curation/sections', requireFullAdmin, controller.saveHomepageSections);
router.put('/curation/ticker', requireFullAdmin, controller.saveLiveTickerSettings);
router.put('/curation/featured/:kind', requireFullAdmin, controller.saveFeaturedOrder);
router.post('/curation/banners', requireFullAdmin, controller.createBanner);
router.patch('/curation/banners/:id', requireFullAdmin, controller.updateBanner);
router.delete('/curation/banners/:id', requireFullAdmin, controller.deleteBanner);
router.post('/master-data', requireFullAdmin, controller.createMasterDataItem);
router.patch('/master-data/:id', requireFullAdmin, controller.updateMasterDataItem);
router.delete('/master-data/:id', requireFullAdmin, controller.deleteMasterDataItem);

// Phase 7: Settings, Plans, Feature Flags, Maintenance, Broadcasts, RBAC, Audit Logs & Data Exports
router.get('/settings', requireFullAdmin, controller.getAdminSettings);
router.put('/settings/:group', requireFullAdmin, controller.saveAdminSettingGroup);
router.put('/plans/:id', requireFullAdmin, controller.updateSubscriptionPlan);
router.post('/notifications/templates', requireFullAdmin, controller.upsertNotificationTemplate);
router.post('/notifications/broadcast', requireFullAdmin, controller.sendAdminBroadcast);
router.get('/audit-logs', requireFullAdmin, controller.getAuditLogs);
router.get('/exports/:dataset', requireFullAdmin, controller.exportPlatformDataset);

// AI Logo Studio Admin Controls (Phase 3)
router.get('/ai-logos', requireFullAdmin, controller.getAdminAiLogos);
router.patch('/ai-logos/:id/moderate', requireFullAdmin, controller.moderateAiLogo);
router.put('/ai-logos/config', requireFullAdmin, controller.saveAiLogoConfig);

export const adminRoutes = router;

