import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronRight, Flame, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { BarChart } from "../components/charts/BarChart";
import { LineChart } from "../components/charts/LineChart";
import { CountUp } from "../components/CountUp";
import { Heatmap } from "../components/Heatmap";
import { InsightCards } from "../components/InsightCards";
import { useToday } from "../lib/hooks";
import { weeklyBars, xpPoints } from "../lib/series";

export default function ProgressPage() {
  const today = useToday();
  const { data, isPending, isError } = useQuery({ queryKey: ["stats"], queryFn: () => api.stats(today) });

  if (isPending) return <div className="px-4"><div className="h-64 animate-pulse rounded-3xl bg-surface" /></div>;
  if (isError || !data) return <p className="px-4 font-bold">Não foi possível carregar o progresso.</p>;

  const unlocked = data.achievements.filter((a) => a.unlocked).length;
  const tiles = [
    { label: "Sequência", value: data.dayStreak, suffix: "d", Icon: Flame },
    { label: "XP total", value: data.totalXp, suffix: "XP", Icon: Zap },
    { label: "Semana", value: data.weekPct, suffix: "%" },
    { label: "Mês", value: data.monthPct, suffix: "%" },
  ];

  return (
    <div className="space-y-5 px-4">
      <h1 className="text-3xl font-black">Progresso</h1>

      <div className="grid grid-cols-2 gap-3">
        {tiles.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, type: "spring", stiffness: 260, damping: 22 }}
            className="rounded-3xl bg-surface p-3.5 text-center shadow-card"
          >
            <div className="flex items-center justify-center gap-1 text-3xl font-black">
              {s.Icon && <s.Icon size={22} className="text-accent" strokeWidth={2.6} aria-hidden />}
              <CountUp value={s.value} />
              <span className="text-lg text-muted">{s.suffix}</span>
            </div>
            <div className="text-xs font-bold text-muted">{s.label}</div>
          </motion.div>
        ))}
      </div>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Insights</h2>
        <InsightCards insights={data.insights} />
      </section>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="text-lg font-extrabold">Cumprimento por semana</h2>
        <p className="mb-3 text-xs font-semibold text-muted">Últimas 12 semanas · toque numa barra</p>
        <BarChart bars={weeklyBars(data.weekly)} label="Cumprimento por semana" />
      </section>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="text-lg font-extrabold">XP acumulado</h2>
        <p className="mb-3 text-xs font-semibold text-muted">Últimas 12 semanas · toque num ponto</p>
        <LineChart points={xpPoints(data.weekly)} label="XP acumulado por semana" />
      </section>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="mb-3 text-lg font-extrabold">Últimos 120 dias</h2>
        <Heatmap days={data.heatmap} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">Seus hábitos</h2>
        {data.habits.length === 0 ? (
          <p className="rounded-3xl bg-surface p-5 text-center font-semibold text-muted shadow-card">
            Crie um hábito na aba Hoje para ver o progresso dele aqui.
          </p>
        ) : (
          <ul className="space-y-3">
            {data.habits.map((h) => (
              <li key={h.id}>
                <Link
                  to={`/progresso/habito/${h.id}`}
                  className="block rounded-3xl bg-surface p-4 shadow-card transition-transform active:scale-[0.98]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 items-center justify-center rounded-2xl text-2xl" style={{ background: `${h.color}26` }}>
                      {h.emoji}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{h.name}</div>
                      <div className="text-xs font-semibold text-muted">
                        Nível {h.level.level} · {h.level.xp} XP · 🔥 {h.streak} (melhor {h.bestStreak})
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-black">{h.weekPct}%</div>
                      <div className="text-[11px] font-bold text-muted">semana</div>
                    </div>
                    <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(h.level.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso para o nível ${h.level.level + 1}`}>
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: h.color }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.round(h.level.progress * 100)}%` }}
                      transition={{ type: "spring", stiffness: 100, damping: 20 }}
                    />
                  </div>
                  <div className="mt-1 text-[11px] font-semibold text-muted">
                    {h.level.xpIntoLevel}/{h.level.xpForNext} XP para o nível {h.level.level + 1}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-extrabold">
          Conquistas <span className="text-muted">{unlocked}/{data.achievements.length}</span>
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {data.achievements.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              className={`rounded-3xl bg-surface p-4 shadow-card ${a.unlocked ? "" : "opacity-50 grayscale"}`}
            >
              <div className="text-3xl">{a.emoji}</div>
              <div className="mt-1 font-extrabold leading-tight">{a.title}</div>
              <div className="text-xs font-semibold text-muted">{a.description}</div>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
}
