import { motion } from "framer-motion";
import { BarChart3, CalendarCheck, Users } from "lucide-react";
import { NavLink } from "react-router-dom";

const ITEMS = [
  { to: "/", label: "Hoje", Icon: CalendarCheck, end: true },
  { to: "/progresso", label: "Progresso", Icon: BarChart3, end: false },
  { to: "/grupo", label: "Grupo", Icon: Users, end: false },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Navegação principal"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/90 backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
        {ITEMS.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="relative flex min-w-20 flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5">
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-2xl bg-accent-soft"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  />
                )}
                <Icon size={24} strokeWidth={isActive ? 2.6 : 2} className={`relative ${isActive ? "text-accent" : "text-muted"}`} />
                <span className={`relative text-[11px] font-bold ${isActive ? "text-accent" : "text-muted"}`}>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
