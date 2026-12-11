import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { BarChart } from "../components/charts/BarChart";
import { LineChart } from "../components/charts/LineChart";
import { CountUp } from "../components/CountUp";
import { Heatmap } from "../components/Heatmap";
import { ProgressRing } from "../components/ProgressRing";
import { longDate } from "../lib/date";
import { useToday } from "../lib/hooks";
import { weekdayBars, xpPoints } from "../lib/series";

export default function HabitDetailPage() {
  const { id = "" } = useParams();
  const today = useToday();
  const { data, isPending, isError } = useQuery({
    // começa com "stats" para ser atualizado quando um hábito é marcado
    queryKey: ["stats", "habit", id, today],
    queryFn: () => api.habitStats(id, today),
    retry: false,
  });

  // Com chaves: scrollTo pode devolver uma Promise, que o React tentaria chamar como "cleanup".
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  const back = (
    <Link to="/progresso" className="inline-flex h-11 items-center gap-1 rounded-full bg-surface pl-2 pr-4 font-extrabold text-muted shadow-card">
      <ChevronLeft size={22} aria-hidden /> Progresso
    </Link>
  );

  if (isPending) {
    return (
      <div className="space-y-4 px-4">
        {back}
        <div className="h-64 animate-pulse rounded-3xl bg-surface" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="space-y-4 px-4">
        {back}
        <p className="font-bold">Não foi possível carregar este hábito.</p>
      </div>
    );
  }

  const { habit: h } = data;
  const tiles = [
    { label: "Sequência atual", value: h.streak, suffix: "d" },
    { label: "Recorde", value: h.bestStreak, suffix: "d" },
    { label: "Checks", value: h.totalChecks, suffix: "" },
    { label: "XP", value: h.level.xp, suffix: "" },
    { label: "Últimos 30 dias", value: data.monthPct, suffix: "%" },
    { label: "Desde o início", value: data.allPct, suffix: "%" },
  ];
  // Seleciona de início o dia da semana de hoje.
  const todayWeekday = new Date(`${today}T12:00:00`).getDay();

  return (
    <div className="space-y-5 px-4">
      {back}

      <section className="flex items-center gap-4 rounded-3xl bg-surface p-4 shadow-card">
        <ProgressRing value={h.level.progress} size={84} stroke={9} color={h.color}>
          <span className="text-3xl">{h.emoji}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-black">{h.name}</h1>
          <div className="font-extrabold">Nível {h.level.level}</div>
          <div className="text-xs font-semibold text-muted">
            Faltam {h.level.xpForNext - h.level.xpIntoLevel} XP para o nível {h.level.level + 1}
          </div>
          <div className="text-xs font-semibold text-muted">Desde {longDate(data.since)}</div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        {tiles.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, type: "spring", stiffness: 260, damping: 22 }}
            className="rounded-3xl bg-surface p-3 text-center shadow-card"
          >
            <div className="text-2xl font-black">
              <CountUp value={s.value} />
              <span className="text-base text-muted">{s.suffix}</span>
            </div>
            <div className="text-xs font-bold text-muted">{s.label}</div>
          </motion.div>
        ))}
      </div>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="mb-3 text-lg font-extrabold">Calendário</h2>
        <Heatmap
          days={data.heatmap}
          color={h.color}
          describe={(d) => (d.due === 0 ? "não programado" : d.done > 0 ? "feito" : "não feito")}
        />
      </section>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="text-lg font-extrabold">Por dia da semana</h2>
        <p className="mb-3 text-xs font-semibold text-muted">Cumprimento desde o início (até 1 ano)</p>
        <BarChart bars={weekdayBars(data.weekdays)} label="Cumprimento por dia da semana" color={h.color} initial={todayWeekday} />
      </section>

      <section className="rounded-3xl bg-surface p-4 shadow-card">
        <h2 className="text-lg font-extrabold">XP acumulado</h2>
        <p className="mb-3 text-xs font-semibold text-muted">Últimas 12 semanas</p>
        <LineChart points={xpPoints(data.weekly)} label={`XP acumulado de ${h.name}`} color={h.color} />
      </section>
    </div>
  );
}
