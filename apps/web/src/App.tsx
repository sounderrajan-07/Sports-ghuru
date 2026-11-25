import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.js';
import { PreferencesProvider } from './context/PreferencesContext.js';
import { LiveScoreTicker } from './components/common/LiveScoreTicker.js';
import { Navbar } from './components/common/Navbar.js';
import { Footer } from './components/common/Footer.js';
import { MobileBottomNav } from './components/common/MobileBottomNav.js';

// Sports News & Live Scores & Events Pages
import { HomePage } from './features/home/HomePage.js';
import { NewsListPage } from './features/news/NewsListPage.js';
import { NewsDetailPage } from './features/news/NewsDetailPage.js';
import { LiveScoreCenterPage } from './features/scores/LiveScoreCenterPage.js';
import { SportsEventsPage } from './features/events/SportsEventsPage.js';

// Academy & Booking Features
import { AcademiesSearchPage } from './features/academies/AcademiesSearchPage.js';
import { AcademyDetailPage } from './features/academies/AcademyDetailPage.js';
import { CoachesPage } from './features/coaches/CoachesPage.js';
import { FacilitiesPage } from './features/facilities/FacilitiesPage.js';
import { CampsPage } from './features/camps/CampsPage.js';
import { TournamentsPage } from './features/tournaments/TournamentsPage.js';
import { TournamentDetailPage } from './features/tournaments/TournamentDetailPage.js';
import { AcademyRegistrationWizard } from './features/academy-portal/AcademyRegistrationWizard.js';
import { AcademyPortal } from './features/academy-portal/AcademyPortal.js';
import { AdminPortal } from './features/admin/AdminPortal.js';
import { LoginPage } from './features/auth/LoginPage.js';
import { RegisterPage } from './features/auth/RegisterPage.js';
import { AthletesPage, AthleteProfilePage } from './features/athletes/AthletesPage.js';
import { AthleteDashboardPage } from './features/athletes/AthleteDashboardPage.js';
import { LeaderboardsPage } from './features/athletes/LeaderboardsPage.js';
import { MatchesHubPage } from './features/matches/MatchesHubPage.js';
import { MatchScoreboardPage } from './features/matches/MatchScoreboardPage.js';
import { LiveScorerConsolePage } from './features/matches/LiveScorerConsolePage.js';

const MainApp: React.FC = () => {
  const location = useLocation();
  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  // Amaze Times pattern: /admin renders a dedicated, standalone administration environment
  if (isAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950">
        <Routes>
          <Route path="/admin" element={<AdminPortal />} />
          <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen w-full overflow-x-clip bg-slate-950 text-slate-100 selection:bg-emerald-500 selection:text-slate-950">
      {/* Top Live Breaking News & Score Ticker */}
      <LiveScoreTicker />

      {/* Main Navigation */}
      <Navbar />

      {/* Core Public App View */}
      <main className="flex-1">
        <Routes>
          {/* Sports News & Scores */}
          <Route path="/" element={<HomePage />} />
          <Route path="/news" element={<NewsListPage />} />
          <Route path="/news/:slug" element={<NewsDetailPage />} />
          <Route path="/scores" element={<LiveScoreCenterPage />} />
          <Route path="/events" element={<SportsEventsPage />} />

          {/* Academy Discovery & Bookings */}
          <Route path="/academies" element={<AcademiesSearchPage />} />
          <Route path="/academies/:slug" element={<AcademyDetailPage />} />
          <Route path="/athletes" element={<AthletesPage />} />
          <Route path="/athletes/:slug" element={<AthleteProfilePage />} />
          <Route path="/athlete-portal" element={<AthleteDashboardPage />} />
          <Route path="/leaderboards" element={<LeaderboardsPage />} />
          <Route path="/matches" element={<MatchesHubPage />} />
          <Route path="/matches/:id" element={<MatchScoreboardPage />} />
          <Route path="/matches/:id/score" element={<LiveScorerConsolePage />} />
          <Route path="/coaches" element={<CoachesPage />} />
          <Route path="/facilities" element={<FacilitiesPage />} />
          <Route path="/camps" element={<CampsPage />} />
          <Route path="/tournaments" element={<TournamentsPage />} />
          <Route path="/tournaments/:slug" element={<TournamentDetailPage />} />

          {/* Academy Management & Portals */}
          <Route path="/list-your-academy" element={<AcademyRegistrationWizard />} />
          <Route path="/academy-portal" element={<AcademyPortal />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Footer */}
      <Footer />

      {/* Mobile Sticky Bottom App Navigation */}
      <MobileBottomNav />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <MainApp />
        </BrowserRouter>
      </PreferencesProvider>
    </AuthProvider>
  );
};
