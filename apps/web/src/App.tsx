import React, { Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from './lib/api.js';
import { queryClient } from './lib/query.js';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import { PreferencesProvider } from './context/PreferencesContext.js';
import { ToastProvider } from './context/ToastContext.js';
import { LiveScoreTicker } from './components/common/LiveScoreTicker.js';
import { Navbar } from './components/common/Navbar.js';
import { Footer } from './components/common/Footer.js';
import { MobileBottomNav } from './components/common/MobileBottomNav.js';
import { applySeo, DEFAULT_TITLE, DEFAULT_DESCRIPTION } from './lib/seo.js';

// Static per-section titles/descriptions (detail pages override via useSeo).
const ROUTE_SEO: Array<[RegExp, string, string]> = [
  [/^\/$/, DEFAULT_TITLE, DEFAULT_DESCRIPTION],
  [/^\/news\//, 'Sports News', 'Latest Tamil Nadu sports news, results and stories.'],
  [/^\/news/, 'Sports News', 'Latest Tamil Nadu sports news, results and stories.'],
  [/^\/scores/, 'Live Scores', 'Live scores and fixtures across cricket, football, kabaddi, badminton, tennis, basketball and volleyball.'],
  [/^\/events/, 'Sports Events', 'Upcoming tournaments, selection trials and sports events in Chennai and Tamil Nadu.'],
  [/^\/academies\//, 'Academy', 'Verified sports academies in Chennai — coaches, facilities, fees and free trial sessions.'],
  [/^\/academies/, 'Sports Academies in Chennai', 'Discover verified sports academies in Chennai and book a 100% free trial session.'],
  [/^\/athletes\/me|^\/athlete-portal/, 'Athlete Dashboard', 'Your verified athlete profile, stats and milestones.'],
  [/^\/athletes\/compare/, 'Player Comparison', 'Compare verified athlete stats side by side.'],
  [/^\/athletes/, 'Athletes', 'Verified athlete profiles and career stats across seven sports.'],
  [/^\/leaderboards/, 'Leaderboards', 'Official Chennai and Tamil Nadu athlete leaderboards with transparent ranking.'],
  [/^\/team-leaderboard/, 'Team Leaderboard', 'Team rankings with a transparent points system (win 3, draw 1) from verified match results.'],
  [/^\/detailed-leaderboards/, 'Detailed Sport Leaderboards', 'Cricket batting/bowling/fielding, kabaddi raid points, Super 10s and High 5s — by format, ball type, region and season.'],
  [/^\/matches\/[^/]+\/score/, 'Live Scoring Console', 'Score matches live with rule-driven scoring engines.'],
  [/^\/matches\/[^/]+/, 'Match Centre', 'Live scorecard, commentary and match analytics.'],
  [/^\/matches/, 'Match Centre', 'Create teams, score matches live and track results.'],
  [/^\/teams\//, 'Team', 'Team roster, fixtures and match history.'],
  [/^\/coaches|^\/coach-portal/, 'Coaches', 'Certified NIS, BWF and BCCI coaches and training programmes.'],
  [/^\/courses/, 'Training Courses', 'Structured sports training courses and certifications.'],
  [/^\/officials/, 'Match Officials', 'Registered referees, umpires and scorers.'],
  [/^\/facilities/, 'Turfs & Facilities', 'Book turfs, courts and nets in Chennai.'],
  [/^\/camps/, 'Holiday Camps', 'Youth holiday sports camps in Chennai.'],
  [/^\/tournaments\//, 'Tournament', 'Youth tournament fixtures, draws and registrations.'],
  [/^\/tournaments|^\/organiser-portal/, 'Tournaments', 'Youth tournaments, fixtures and team registrations.'],
  [/^\/list-your-academy/, 'List Your Academy', 'Partner with Sports Ghuru and reach Chennai athletes and parents.'],
  [/^\/academy-portal/, 'Academy Portal', 'Manage trials, batches, students and subscriptions.'],
  [/^\/login/, 'Log In', 'Log in to Sports Ghuru.'],
  [/^\/register/, 'Create Account', 'Create your free Sports Ghuru athlete or parent account.'],
  [/^\/notifications/, 'Notifications', 'Match alerts, trial updates and tournament notifications.'],
  [/^\/admin/, 'Admin Console', 'Sports Ghuru administration.'],
];

function useRouteSeo(pathname: string) {
  React.useEffect(() => {
    const match = ROUTE_SEO.find(([re]) => re.test(pathname));
    if (match) applySeo(match[1], match[2]);
  }, [pathname]);
}

// Route-level code splitting: every feature page (and its heavy deps such as
// Recharts / QRCode / scorer consoles) is loaded on demand instead of in the
// initial bundle. Previously App.tsx statically imported all of them, which
// produced a single 1.7 MB chunk for every visitor, including anonymous ones.
const lazyNamed = <T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  key: keyof T,
) => React.lazy(() => loader().then((m) => ({ default: m[key] as React.ComponentType<any> })));

const HomePage = lazyNamed(() => import('./features/home/HomePage.js'), 'HomePage');
const NewsListPage = lazyNamed(() => import('./features/news/NewsListPage.js'), 'NewsListPage');
const NewsDetailPage = lazyNamed(() => import('./features/news/NewsDetailPage.js'), 'NewsDetailPage');
const LiveScoreCenterPage = lazyNamed(() => import('./features/scores/LiveScoreCenterPage.js'), 'LiveScoreCenterPage');
const SportsEventsPage = lazyNamed(() => import('./features/events/SportsEventsPage.js'), 'SportsEventsPage');
const AcademiesSearchPage = lazyNamed(() => import('./features/academies/AcademiesSearchPage.js'), 'AcademiesSearchPage');
const AcademyDetailPage = lazyNamed(() => import('./features/academies/AcademyDetailPage.js'), 'AcademyDetailPage');
const CoachesPage = lazyNamed(() => import('./features/coaches/CoachesPage.js'), 'CoachesPage');
const CoachPortalPage = lazyNamed(() => import('./features/coaches/CoachPortalPage.js'), 'CoachPortalPage');
const FacilitiesPage = lazyNamed(() => import('./features/facilities/FacilitiesPage.js'), 'FacilitiesPage');
const CampsPage = lazyNamed(() => import('./features/camps/CampsPage.js'), 'CampsPage');
const TournamentsPage = lazyNamed(() => import('./features/tournaments/TournamentsPage.js'), 'TournamentsPage');
const TournamentDetailPage = lazyNamed(() => import('./features/tournaments/TournamentDetailPage.js'), 'TournamentDetailPage');
const CertificatePage = lazyNamed(() => import('./features/tournaments/CertificatePage.js'), 'CertificatePage');
const OrganiserPortalPage = lazyNamed(() => import('./features/tournaments/OrganiserPortalPage.js'), 'OrganiserPortalPage');
const AcademyRegistrationWizard = lazyNamed(() => import('./features/academy-portal/AcademyRegistrationWizard.js'), 'AcademyRegistrationWizard');
const AcademyPortal = lazyNamed(() => import('./features/academy-portal/AcademyPortal.js'), 'AcademyPortal');
const AdminPortal = lazyNamed(() => import('./features/admin/AdminPortal.js'), 'AdminPortal');
const LoginPage = lazyNamed(() => import('./features/auth/LoginPage.js'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('./features/auth/RegisterPage.js'), 'RegisterPage');
const AthletesPage = lazyNamed(() => import('./features/athletes/AthletesPage.js'), 'AthletesPage');
const AthleteProfilePage = lazyNamed(() => import('./features/athletes/AthletesPage.js'), 'AthleteProfilePage');
const AthleteDashboardPage = lazyNamed(() => import('./features/athletes/AthleteDashboardPage.js'), 'AthleteDashboardPage');
const LeaderboardsPage = lazyNamed(() => import('./features/athletes/LeaderboardsPage.js'), 'LeaderboardsPage');
const TeamLeaderboardPage = lazyNamed(() => import('./features/athletes/TeamLeaderboardPage.js'), 'TeamLeaderboardPage');
const DetailedLeaderboardsPage = lazyNamed(() => import('./features/athletes/DetailedLeaderboardsPage.js'), 'DetailedLeaderboardsPage');
const PlayerComparisonPage = lazyNamed(() => import('./features/athletes/PlayerComparisonPage.js'), 'PlayerComparisonPage');
const MatchesHubPage = lazyNamed(() => import('./features/matches/MatchesHubPage.js'), 'MatchesHubPage');
const MatchScoreboardPage = lazyNamed(() => import('./features/matches/MatchScoreboardPage.js'), 'MatchScoreboardPage');
const LiveScorerConsolePage = lazyNamed(() => import('./features/matches/LiveScorerConsolePage.js'), 'LiveScorerConsolePage');
const BroadcastOverlayPage = lazyNamed(() => import('./features/matches/BroadcastOverlayPage.js'), 'BroadcastOverlayPage');
const AuctionBoardPage = lazyNamed(() => import('./features/tournaments/AuctionBoardPage.js'), 'AuctionBoardPage');
const ScorersPage = lazyNamed(() => import('./features/scorers/ScorersPage.js'), 'ScorersPage');
const NewMatchPage = lazyNamed(() => import('./features/matches/NewMatchPage.js'), 'NewMatchPage');
const SeriesPlannerPage = lazyNamed(() => import('./features/matches/SeriesPlannerPage.js'), 'SeriesPlannerPage');
const InviteAcceptPage = lazyNamed(() => import('./features/matches/InviteAcceptPage.js'), 'InviteAcceptPage');
const CelebrationDemoPage = lazyNamed(() => import('./features/demo/CelebrationDemoPage.js'), 'CelebrationDemoPage');
const AnimationsGalleryPage = lazyNamed(() => import('./features/dev/AnimationsGalleryPage.js'), 'AnimationsGalleryPage');
const TeamDashboardPage = lazyNamed(() => import('./features/matches/TeamDashboardPage.js'), 'TeamDashboardPage');
const NotificationsPage = lazyNamed(() => import('./features/notifications/NotificationsPage.js'), 'NotificationsPage');
const CoursesPage = lazyNamed(() => import('./features/courses/CoursesPage.js'), 'CoursesPage');
const CourseDetailPage = lazyNamed(() => import('./features/courses/CoursesPage.js'), 'CourseDetailPage');
const OfficialsPage = lazyNamed(() => import('./features/officials/OfficialsPage.js'), 'OfficialsPage');

const RouteFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10" aria-busy="true" aria-label="Loading page">
    <div className="h-10 w-64 max-w-full rounded-xl bg-slate-900 animate-pulse mb-6" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div key={i} className="h-64 rounded-2xl bg-slate-900 border border-slate-800 animate-pulse" />
      ))}
    </div>
  </div>
);

const RoleDashboardRedirect: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  if (isLoading) return null;
  if (!isAuthenticated || !user) return <Navigate to="/login" replace />;
  const role = user.role;
  if (role === 'ACADEMY_OWNER' || role === 'ACADEMY_STAFF') return <Navigate to="/academy-portal" replace />;
  if (role === 'COACH') return <Navigate to="/coach-portal" replace />;
  if (role === 'TOURNAMENT_ORGANISER') return <Navigate to="/organiser-portal" replace />;
  if (role === 'SCORER') return <Navigate to="/scorer" replace />;
  if (role === 'SUPER_ADMIN' || role === 'SPORTS_ADMIN' || role === 'EDITOR') return <Navigate to="/admin" replace />;
  return <Navigate to="/athletes/me" replace />;
};

const MainApp: React.FC = () => {
  const location = useLocation();
  useRouteSeo(location.pathname);
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');
  const curationQuery = useQuery({
    queryKey: ['public-curation'],
    queryFn: async () => {
      const res = await api.get('/curation');
      return res.data?.success ? res.data.data : null;
    },
    staleTime: 30_000,
  });
  const pubSettings = curationQuery.data?.settings;
  const maintenanceOn = !isAdmin && pubSettings?.maintenance?.enabled === true;
  const featureFlags = pubSettings?.featureFlags || {};
  // Scorer console is full-screen tooling: hide public chrome (ticker/footer)
  // so the scoring pad gets the whole viewport on a phone.
  const isScorer = /^\/matches\/[^/]+\/score$/.test(location.pathname);
  // Broadcast overlay: chromeless OBS browser-source — no ticker/nav/footer.
  const isBroadcast = /^\/matches\/[^/]+\/broadcast$/.test(location.pathname);

  if (isBroadcast) {
    return (
      <div className="min-h-screen bg-transparent">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/matches/:id/broadcast" element={<BroadcastOverlayPage />} />
          </Routes>
        </Suspense>
      </div>
    );
  }

  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/admin" element={<AdminPortal />} />
            <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </Suspense>
      </div>
    );
  }

  if (maintenanceOn) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-slate-900 border border-amber-500/40 rounded-2xl p-6 space-y-3">
          <div className="text-xs font-black uppercase tracking-widest text-amber-400">Scheduled Maintenance</div>
          <h1 className="text-xl font-black text-white">{pubSettings?.general?.siteName || 'SPORTS GHURU'}</h1>
          <p className="text-sm text-slate-300">{pubSettings?.maintenance?.message || 'Back shortly.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen w-full overflow-x-clip bg-brand-midnight text-slate-100 selection:bg-emerald-500 selection:text-slate-950">
      {!isScorer && <LiveScoreTicker />}
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/news" element={<NewsListPage />} />
            <Route path="/news/:slug" element={<NewsDetailPage />} />
            <Route path="/scores" element={<LiveScoreCenterPage />} />
            <Route path="/events" element={<SportsEventsPage />} />
            <Route path="/academies" element={<AcademiesSearchPage />} />
            <Route path="/academies/:slug" element={<AcademyDetailPage />} />
            <Route path="/athletes" element={<AthletesPage />} />
            <Route path="/athletes/me" element={<AthleteDashboardPage />} />
            <Route path="/athletes/compare" element={<PlayerComparisonPage />} />
            <Route path="/athletes/:slug" element={<AthleteProfilePage />} />
            <Route path="/athlete-portal" element={<AthleteDashboardPage />} />
            <Route path="/leaderboards" element={<LeaderboardsPage />} />
            <Route path="/team-leaderboard" element={<TeamLeaderboardPage />} />
            <Route path="/detailed-leaderboards" element={<DetailedLeaderboardsPage />} />
            <Route path="/matches" element={<MatchesHubPage />} />
            <Route path="/matches/new" element={<NewMatchPage />} />
            <Route path="/series" element={<SeriesPlannerPage />} />
            <Route path="/invite/:token" element={<InviteAcceptPage />} />
            <Route path="/demo/celebration" element={<CelebrationDemoPage />} />
            <Route path="/dev/animations" element={<AnimationsGalleryPage />} />
            <Route path="/matches/:id" element={<MatchScoreboardPage />} />
            <Route path="/matches/:id/score" element={<LiveScorerConsolePage />} />
            <Route path="/matches/:id/broadcast" element={<BroadcastOverlayPage />} />
            <Route path="/scorer" element={<ScorersPage />} />
            <Route path="/scorers" element={<ScorersPage />} />
            <Route path="/teams/:id" element={<TeamDashboardPage />} />
            <Route path="/coaches" element={<CoachesPage />} />
            <Route path="/coach-portal" element={<CoachPortalPage />} />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/courses/:id" element={<CourseDetailPage />} />
            <Route path="/officials" element={<OfficialsPage />} />
            <Route path="/facilities" element={<FacilitiesPage />} />
            <Route path="/camps" element={<CampsPage />} />
            <Route path="/tournaments" element={featureFlags.tournaments === false ? <Navigate to="/" replace /> : <TournamentsPage />} />
            <Route path="/tournaments/:slug/certificate/:registrationId" element={<CertificatePage />} />
            <Route path="/tournaments/:slug/auction" element={<AuctionBoardPage />} />
            <Route path="/tournaments/:slug" element={<TournamentDetailPage />} />
            <Route path="/organiser-portal" element={<OrganiserPortalPage />} />
            <Route path="/list-your-academy" element={<AcademyRegistrationWizard />} />
            <Route path="/academy-portal" element={<AcademyPortal />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={featureFlags.registrations === false ? <Navigate to="/login" replace /> : <RegisterPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/dashboard" element={<RoleDashboardRedirect />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isScorer && <Footer />}
      {!isScorer && <MobileBottomNav />}
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md bg-slate-900 border border-rose-500/40 rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-black text-rose-400">Something went wrong rendering this view</h2>
            <p className="text-xs text-slate-300 font-mono break-words">{this.state.message}</p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                onClick={() => window.location.reload()}
                className="touch-target px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black"
              >
                Reload Page
              </button>
              <a href="/" className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold">
                Go Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PreferencesProvider>
            <ToastProvider>
              <BrowserRouter>
                <MainApp />
              </BrowserRouter>
            </ToastProvider>
          </PreferencesProvider>
        </AuthProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
};
