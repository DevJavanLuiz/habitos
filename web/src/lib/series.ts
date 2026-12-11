// Converte os dados da API em barras e pontos dos gráficos (usado no Progresso e na tela do hábito).
import type { WeekdayStat, WeekPoint } from "../api";
import type { Bar } from "../components/charts/BarChart";
import type { Point } from "../components/charts/LineChart";
import { parse } from "./date";

export const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const WEEKDAY_AXIS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function shortDate(date: string): string {
  const d = parse(date);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

/** Rótulo no eixo só a cada 3 semanas (contando da atual), para não amontoar. */
const weekAxis = (w: WeekPoint, i: number, n: number) => ((n - 1 - i) % 3 === 0 ? shortDate(w.from) : "");

const weekName = (w: WeekPoint) =>
  `${shortDate(w.from)} a ${shortDate(w.to)}${w.current ? " (em andamento)" : ""}`;

export function weeklyBars(weeks: WeekPoint[]): Bar[] {
  return weeks.map((w, i) => ({
    key: w.from,
    axis: weekAxis(w, i, weeks.length),
    value: w.due === 0 ? null : w.pct,
    detail: w.due === 0 ? `${weekName(w)} · nada programado` : `${weekName(w)} · ${w.pct}% (${w.done} de ${w.due})`,
  }));
}

export function xpPoints(weeks: WeekPoint[]): Point[] {
  return weeks.map((w, i) => ({
    key: w.from,
    axis: weekAxis(w, i, weeks.length),
    value: w.xpTotal,
    detail: `${weekName(w)} · ${w.xpTotal.toLocaleString("pt-BR")} XP (+${w.xpGained} na semana)`,
  }));
}

export function weekdayBars(stats: WeekdayStat[]): Bar[] {
  return stats.map((s) => ({
    key: String(s.weekday),
    axis: WEEKDAY_AXIS[s.weekday],
    value: s.due === 0 ? null : s.pct,
    detail:
      s.due === 0
        ? `${WEEKDAY_NAMES[s.weekday]} · nada programado`
        : `${WEEKDAY_NAMES[s.weekday]} · ${s.pct}% (${s.done} de ${s.due})`,
  }));
}
