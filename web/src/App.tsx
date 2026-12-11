import { AnimatePresence, motion } from "framer-motion";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { BottomNav } from "./components/BottomNav";
import { useMe } from "./lib/hooks";
import AuthPage from "./pages/AuthPage";
import GroupPage from "./pages/GroupPage";
import HabitDetailPage from "./pages/HabitDetailPage";
import JoinPage from "./pages/JoinPage";
import ProfilePage from "./pages/ProfilePage";
import ProgressPage from "./pages/ProgressPage";
import TodayPage from "./pages/TodayPage";

/** Estrutura do app logado: topo com avatar, conteúdo animado e navegação inferior. */
function Shell() {
  const me = useMe();
  const location = useLocation();

  if (me.isPending) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-5xl">
        <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1 }}>
          🔥
        </motion.span>
      </div>
    );
  }
  if (me.isError || !me.data) {
    return <Navigate to={`/auth?next=${encodeURIComponent(location.pathname)}`} replace />;
  }

  return (
    <div className="pb-nav mx-auto min-h-dvh max-w-md">
      <header
        className="flex items-center justify-between px-4 pb-3"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top))" }}
      >
        <span className="text-xl font-black tracking-tight text-accent">Hábitos</span>
        <Link
          to="/perfil"
          aria-label="Perfil"
          className="flex size-11 items-center justify-center rounded-full bg-surface text-2xl shadow-card"
        >
          {me.data.avatarEmoji}
        </Link>
      </header>

      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <Routes location={location}>
            <Route path="/" element={<TodayPage />} />
            <Route path="/progresso" element={<ProgressPage />} />
            <Route path="/progresso/habito/:id" element={<HabitDetailPage />} />
            <Route path="/grupo" element={<GroupPage />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.main>
      </AnimatePresence>

      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/join/:code" element={<JoinPage />} />
      <Route path="/*" element={<Shell />} />
    </Routes>
  );
}
