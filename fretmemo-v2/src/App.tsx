import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, HashRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { RouteAnalyticsTracker } from "./components/analytics/RouteAnalyticsTracker";
import { PageSkeleton } from "./components/ui/page-skeleton";
import { ErrorBoundary } from "./components/ui/error-boundary";
import { useSoundStore } from "./stores/useSoundStore";
import { LEARN_PATH, LEARN_SESSION_PATH } from "./data/improv/trackMeta";
import { legacyImprovRedirect } from "./data/improv/legacyImprovRedirect";

const Home = lazy(() => import("./pages/Home"));
const Practice = lazy(() => import("./pages/Practice"));
const Sound = lazy(() => import("./pages/Sound"));
const Library = lazy(() => import("./pages/Library"));
const ScoreViewer = lazy(() => import("./pages/ScoreViewer"));
const Technique = lazy(() => import("./pages/Technique"));
const Challenges = lazy(() => import("./pages/Challenges"));
const Me = lazy(() => import("./pages/Me"));
const TheoryTool = lazy(() => import("./pages/TheoryTool"));
const EarTraining = lazy(() => import("./pages/EarTraining"));
const RhythmDojo = lazy(() => import("./pages/RhythmDojo"));
const ImprovTraining = lazy(() => import("./pages/ImprovTraining"));
const Learn = lazy(() => import("./pages/Learn"));

const basename = import.meta.env.BASE_URL.replace(/\/+$/, "") || "/";

function LegacyImprovRedirect() {
  const location = useLocation();
  const path = location.pathname.replace(/\/+$/, "") || "/";
  const target = legacyImprovRedirect(path) ?? LEARN_PATH;
  return <Navigate to={`${target}${location.search}${location.hash}`} replace />;
}

function AppRoutes() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RouteAnalyticsTracker />
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/train" element={<Library />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/sound" element={<Sound />} />
          <Route path="/library" element={<Navigate to="/train" replace />} />
          <Route path="/scores" element={<ScoreViewer />} />
          <Route path="/technique/:id" element={<Technique />} />
          <Route path="/theory/:toolId" element={<TheoryTool />} />
          <Route path="/ear-training/:mode" element={<EarTraining />} />
          <Route path="/rhythm/:mode" element={<RhythmDojo />} />
          <Route path={LEARN_PATH} element={<Learn />} />
          <Route path={LEARN_SESSION_PATH} element={<ImprovTraining />} />
          <Route path={`${LEARN_PATH}/:trackId/:moduleId`} element={<ImprovTraining />} />
          <Route path={`${LEARN_PATH}/:trackId`} element={<ImprovTraining />} />
          <Route path="/improv" element={<LegacyImprovRedirect />} />
          <Route path="/improv/:legacyId" element={<LegacyImprovRedirect />} />
          <Route path="/challenges" element={<Challenges />} />
          <Route path="/me" element={<Me />} />
          <Route path="/progress" element={<Navigate to="/me?section=progress" replace />} />
          <Route path="/settings" element={<Navigate to="/me?section=settings" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

function App() {
  useEffect(() => {
    void useSoundStore.getState().loadCustomPresets();
  }, []);

  import("./stores/useQuestStore").then(({ useQuestStore }) => {
    useQuestStore.getState().checkAndRefreshQuests();
  }).catch(err => console.error("Failed to refresh quests", err));

  return (
    <ErrorBoundary>
      {import.meta.env.VITE_USE_HASH_ROUTER === "true" ? (
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      ) : (
        <BrowserRouter basename={basename}>
          <AppRoutes />
        </BrowserRouter>
      )}
    </ErrorBoundary>
  );
}

export default App;
