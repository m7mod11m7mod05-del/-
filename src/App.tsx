import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense } from "react";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AuthProvider } from "@/contexts/AuthContext";
import { I18nProvider } from "@/contexts/I18nContext";
import ErrorBoundary from "@/components/ErrorBoundary";
import Layout from "./components/Layout";
import PageLoader from "./components/PageLoader";
import HomePage from "./pages/HomePage";
import ProjectsPage from "./components/ProjectsPage";
import SearchPage from "./components/SearchPage";
import CommunityPage from "./components/CommunityPage";
import LeaderboardPage from "./components/LeaderboardPage";
import AnalyticsPage from "./components/AnalyticsPage";
import AboutPage from "./components/AboutPage";
import ContactPage from "./components/ContactPage";
import DiscussionRoomsPage from "./components/DiscussionRoomsPage";
import SectorPage from "./components/SectorPage";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import ProjectDetailPage from "./pages/ProjectDetailPage";
import AdminPage from "./pages/AdminPage";
import MessagesPage from "./components/MessagesPage";
import ChallengesPage from "./components/ChallengesPage";
import LiveRoomsPage from "./components/LiveRoomsPage";
import InvestorDashboard from "./components/InvestorDashboard";
import ApiDocsPage from "./components/ApiDocsPage";
import SectorActionPage from "./components/SectorActionPage";
import UserProfilePage from "./components/UserProfilePage";
import SmartSearchPage from "./components/SmartSearchPage";
import MentorshipPage from "./components/MentorshipPage";
import MarketplacePage from "./components/MarketplacePage";
import CrowdfundingPage from "./components/CrowdfundingPage";
import AIMatchmakingPage from "./components/AIMatchmakingPage";
import SectorReportsPage from "./components/SectorReportsPage";
import PartnershipsPage from "./components/PartnershipsPage";
import NotFound from "./pages/NotFound";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import RuntimeI18nTranslator from "./components/RuntimeI18nTranslator";
import { publicFeatureFlags } from "./config/publicFeatures";

// Blog Pages - lazy loaded for performance
const BlogPage = lazy(() => import("./pages/blog/BlogPage"));
const BlogArticlePage = lazy(() => import("./pages/blog/BlogArticlePage"));

// Video Pages - lazy loaded for performance
const VideoPage = lazy(() => import("./pages/videos/VideoPage"));
const VideoArticlePage = lazy(() => import("./pages/videos/VideoArticlePage"));

// Referral Page - lazy loaded for performance
const ReferralLandingPage = lazy(() => import("./pages/ReferralLandingPage"));

// Press & Media Kit Page - lazy loaded for performance
const PressKitPage = lazy(() => import("./pages/PressKitPage"));

// ── Startup Lab — lazy-loaded so NONE of its code enters the initial bundle.
// Each page is a separate dynamic import → Vite emits one chunk per page.
const StartupLabPage     = lazy(() => import("./modules/startup-lab/pages/StartupLabPage"));
const IdeaFeedPage       = lazy(() => import("./modules/startup-lab/pages/IdeaFeedPage"));
const IdeaDetailPage     = lazy(() => import("./modules/startup-lab/pages/IdeaDetailPage"));
const StartupProjectPage = lazy(() => import("./modules/startup-lab/pages/StartupProjectPage"));
const StartupProjectsPage = lazy(() => import("./modules/startup-lab/pages/StartupProjectsPage"));
const ReputationPage     = lazy(() => import("./modules/startup-lab/pages/ReputationPage"));

const SeoLandingPage    = lazy(() => import("./pages/SeoLandingPage"));
const EnglishSeoLandingPage = lazy(() => import("./pages/EnglishSeoLandingPage"));
const FrenchSeoLandingPage = lazy(() => import("./pages/FrenchSeoLandingPage"));
const TrendingProjectsPage = lazy(() => import("./pages/TrendingProjectsPage"));
const PublicProjectPage = lazy(() => import("./pages/PublicProjectPage"));
const PublicProjectAnalyticsPage = lazy(() => import("./pages/PublicProjectAnalyticsPage"));
const PublicFeatureDisabledPage = lazy(() => import("./pages/PublicFeatureDisabledPage"));

// Minimal spinner — zero external deps so it adds nothing to initial bundle
const LabFallback = () => <PageLoader label="جاري تحميل الصفحة…" />;

const FeatureDisabledRoute = () => (
  <Suspense fallback={<PageLoader />}>
    <PublicFeatureDisabledPage />
  </Suspense>
);

const PublicProjectRoute = ({ lang }: { lang: "ar" | "en" | "fr" }) => (
  publicFeatureFlags.publicProjectPages ? (
    <Suspense fallback={<PageLoader />}>
      <RouteErrorBoundary>
        <PublicProjectPage lang={lang} />
      </RouteErrorBoundary>
    </Suspense>
  ) : <FeatureDisabledRoute />
);

const TrendingProjectsRoute = () => (
  publicFeatureFlags.publicProjectPages ? (
    <Suspense fallback={<PageLoader />}>
      <RouteErrorBoundary>
        <TrendingProjectsPage />
      </RouteErrorBoundary>
    </Suspense>
  ) : <FeatureDisabledRoute />
);

const PublicProjectAnalyticsRoute = () => (
  publicFeatureFlags.publicProjectPages ? (
    <Suspense fallback={<PageLoader />}>
      <RouteErrorBoundary>
        <PublicProjectAnalyticsPage />
      </RouteErrorBoundary>
    </Suspense>
  ) : <FeatureDisabledRoute />
);

// Configured QueryClient with sensible defaults for production
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,      // 5 min cache
      gcTime: 1000 * 60 * 30,        // 30 min garbage collect
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
});

// Route-keyed ErrorBoundary: resets automatically on navigation
const RouteErrorBoundary = ({ children }: { children: React.ReactNode }) => {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <I18nProvider>
      <RuntimeI18nTranslator />
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<RouteErrorBoundary><HomePage /></RouteErrorBoundary>} />
                <Route path="/projects" element={<RouteErrorBoundary><ProjectsPage /></RouteErrorBoundary>} />
                <Route path="/search" element={<RouteErrorBoundary><SearchPage /></RouteErrorBoundary>} />
                <Route path="/community" element={<RouteErrorBoundary><CommunityPage /></RouteErrorBoundary>} />
                <Route path="/leaderboard" element={<RouteErrorBoundary><LeaderboardPage /></RouteErrorBoundary>} />
                <Route path="/analytics" element={<RouteErrorBoundary><AnalyticsPage /></RouteErrorBoundary>} />
                <Route path="/about" element={<RouteErrorBoundary><AboutPage /></RouteErrorBoundary>} />
                <Route path="/contact" element={<RouteErrorBoundary><ContactPage /></RouteErrorBoundary>} />
                <Route path="/discussions" element={<RouteErrorBoundary><DiscussionRoomsPage /></RouteErrorBoundary>} />
                <Route path="/discussions/:sectionId" element={<RouteErrorBoundary><DiscussionRoomsPage /></RouteErrorBoundary>} />
                <Route path="/discussions/:sectionId/:sectorId" element={<RouteErrorBoundary><DiscussionRoomsPage /></RouteErrorBoundary>} />
                <Route path="/sector/:sectionId/:sectorId" element={<RouteErrorBoundary><SectorPage /></RouteErrorBoundary>} />
                <Route path="/sector/:sectionId/:sectorId/:actionType" element={<RouteErrorBoundary><SectorActionPage /></RouteErrorBoundary>} />
                <Route path="/auth" element={<RouteErrorBoundary><AuthPage /></RouteErrorBoundary>} />
                <Route path="/auth/sso/callback" element={<RouteErrorBoundary><AuthPage /></RouteErrorBoundary>} />
                <Route path="/dashboard" element={<ProtectedRoute><RouteErrorBoundary><DashboardPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/project/:projectId" element={<RouteErrorBoundary><ProjectDetailPage /></RouteErrorBoundary>} />
                <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><RouteErrorBoundary><AdminPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/messages" element={<ProtectedRoute><RouteErrorBoundary><MessagesPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/challenges" element={<RouteErrorBoundary><ChallengesPage /></RouteErrorBoundary>} />
                <Route path="/live-rooms" element={<ProtectedRoute feature="community"><RouteErrorBoundary><LiveRoomsPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/investors" element={<ProtectedRoute feature="reports"><RouteErrorBoundary><InvestorDashboard /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/api-docs" element={<RouteErrorBoundary><ApiDocsPage /></RouteErrorBoundary>} />
                <Route path="/profile/:userId" element={<RouteErrorBoundary><UserProfilePage /></RouteErrorBoundary>} />
                <Route path="/smart-search" element={<RouteErrorBoundary><SmartSearchPage /></RouteErrorBoundary>} />
                <Route path="/mentorship" element={<ProtectedRoute feature="mentorship"><RouteErrorBoundary><MentorshipPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/marketplace" element={<ProtectedRoute feature="marketplace"><RouteErrorBoundary><MarketplacePage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/crowdfunding" element={<ProtectedRoute feature="crowdfunding"><RouteErrorBoundary><CrowdfundingPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/ai-matching" element={<ProtectedRoute feature="ai_matching"><RouteErrorBoundary><AIMatchmakingPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/sector-reports" element={<ProtectedRoute feature="sector_reports"><RouteErrorBoundary><SectorReportsPage /></RouteErrorBoundary></ProtectedRoute>} />
                <Route path="/partnerships" element={<ProtectedRoute><RouteErrorBoundary><PartnershipsPage /></RouteErrorBoundary></ProtectedRoute>} />

                {/* Blog Routes */}
                <Route path="/blog" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><BlogPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/blog/:slug" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><BlogArticlePage /></RouteErrorBoundary></Suspense>} />

                {/* Video Routes */}
                <Route path="/videos" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><VideoPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/videos/:slug" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><VideoArticlePage /></RouteErrorBoundary></Suspense>} />

                {/* Referral Routes */}
                <Route path="/referral" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><ReferralLandingPage /></RouteErrorBoundary></Suspense>} />

                {/* Press & Media Kit Route */}
                <Route path="/press" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><PressKitPage /></RouteErrorBoundary></Suspense>} />

                <Route path="/startup-lab" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><StartupLabPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/startup-lab/ideas" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><IdeaFeedPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/startup-lab/ideas/:ideaId" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><IdeaDetailPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/startup-lab/projects" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><StartupProjectsPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/startup-lab/projects/:projectId" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><StartupProjectPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/startup-lab/reputation" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><ReputationPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/seo/:slug" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><SeoLandingPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/seo-en/:slug" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><EnglishSeoLandingPage /></RouteErrorBoundary></Suspense>} />
                <Route path="/seo-fr/:slug" element={<Suspense fallback={<LabFallback />}><RouteErrorBoundary><FrenchSeoLandingPage /></RouteErrorBoundary></Suspense>} />
              </Route>

              {/* Isolated public-growth routes. They do not use Layout, header, footer, or current navigation. */}
              <Route path="/share/project/:slug" element={<PublicProjectRoute lang="ar" />} />
              <Route path="/en/share/project/:slug" element={<PublicProjectRoute lang="en" />} />
              <Route path="/fr/share/project/:slug" element={<PublicProjectRoute lang="fr" />} />
              <Route path="/trending-projects" element={<TrendingProjectsRoute />} />
              <Route path="/en/trending-projects" element={<TrendingProjectsRoute />} />
              <Route path="/fr/projets-tendance" element={<TrendingProjectsRoute />} />
              <Route path="/public-project-analytics" element={<PublicProjectAnalyticsRoute />} />
              <Route path="/en/public-project-analytics" element={<PublicProjectAnalyticsRoute />} />
              <Route path="/fr/analyse-projets-publics" element={<PublicProjectAnalyticsRoute />} />
              <Route path="/public-projects-disabled" element={<FeatureDisabledRoute />} />

              <Route path="/reset-password" element={<RouteErrorBoundary><ResetPasswordPage /></RouteErrorBoundary>} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </I18nProvider>
  </QueryClientProvider>
);

export default App;
