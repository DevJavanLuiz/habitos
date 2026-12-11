// Séries e insights do Progresso: funções puras, sem acesso a banco.
import { addDays, isDue, parseDate, xpEvents, type DayHabit } from "./game.js";

export interface InsightHabit extends DayHabit {
  id: string;
  name: string;
  emoji: string;
}

const pct = (done: number, due: number) => (due === 0 ? 0 : Math.round((done / due) * 100));

/** Soma de dias programados e feitos no intervalo (inclusive). */
export function rangeTotals(habits: DayHabit[], from: string, to: string) {
  let due = 0;
  let done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const h of habits) {
      if (!isDue(h, d)) continue;
      due++;
      if (h.done.has(d)) done++;
    }
  }
  return { due, done, pct: pct(done, due) };
}

function allXpEvents(habits: DayHabit[]) {
  return habits.flatMap((h) => xpEvents(h.done, h.weekdays));
}

function xpBetween(events: { date: string; xp: number }[], from: string, to: string) {
  return events.reduce((sum, e) => (e.date >= from && e.date <= to ? sum + e.xp : sum), 0);
}

export interface WeekPoint {
  from: string;
  to: string;
  due: number;
  done: number;
  pct: number;
  xpGained: number;
  xpTotal: number; // XP acumulado até o fim da semana
  current: boolean; // semana em andamento
}

/**
 * Últimas `weeks` semanas (domingo a sábado). Cumprimento usa os hábitos ativos;
 * XP usa também os arquivados (`xpHabits`), igual ao ranking.
 */
export function weeklySeries(active: DayHabit[], xpHabits: DayHabit[], today: string, weeks = 12): WeekPoint[] {
  const events = allXpEvents(xpHabits);
  const thisSunday = addDays(today, -parseDate(today).getUTCDay());
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(thisSunday, -7 * (weeks - 1 - i));
    const end = addDays(from, 6);
    const to = end < today ? end : today;
    return {
      from,
      to,
      ...rangeTotals(active, from, to),
      xpGained: xpBetween(events, from, to),
      xpTotal: events.reduce((sum, e) => (e.date <= to ? sum + e.xp : sum), 0),
      current: i === weeks - 1,
    };
  });
}

export interface WeekdayStat {
  weekday: number; // 0 = domingo
  days: number; // quantas vezes o dia teve algo programado
  due: number;
  done: number;
  pct: number;
}

export function weekdayStats(habits: DayHabit[], from: string, to: string): WeekdayStat[] {
  const out = Array.from({ length: 7 }, (_, weekday) => ({ weekday, days: 0, due: 0, done: 0, pct: 0 }));
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const t = rangeTotals(habits, d, d);
    if (t.due === 0) continue;
    const s = out[parseDate(d).getUTCDay()];
    s.days++;
    s.due += t.due;
    s.done += t.done;
  }
  for (const s of out) s.pct = pct(s.done, s.due);
  return out;
}

/** Insights comparam períodos que terminam ONTEM, para o dia em aberto não contar como falha. */
export function buildInsights(active: InsightHabit[], xpHabits: DayHabit[], today: string) {
  const end = addDays(today, -1);
  const curFrom = addDays(end, -29);
  const prevTo = addDays(curFrom, -1);
  const prevFrom = addDays(prevTo, -29);

  const cur = rangeTotals(active, curFrom, end);
  const prev = rangeTotals(active, prevFrom, prevTo);
  const events = allXpEvents(xpHabits);
  const comparison =
    cur.due > 0 && prev.due > 0
      ? {
          currentPct: cur.pct,
          previousPct: prev.pct,
          delta: cur.pct - prev.pct,
          xpCurrent: xpBetween(events, curFrom, end),
          xpPrevious: xpBetween(events, prevFrom, prevTo),
        }
      : null;

  // Melhor e pior dia da semana (90 dias, só dias com ao menos 3 ocorrências).
  const eligible = weekdayStats(active, addDays(end, -89), end)
    .filter((s) => s.days >= 3)
    .sort((a, b) => b.pct - a.pct);
  const weekday =
    eligible.length >= 2 && eligible[0].pct > eligible[eligible.length - 1].pct
      ? { best: eligible[0], worst: eligible[eligible.length - 1] }
      : null;

  // Hábito mais forte e o que pede atenção (30 dias, ao menos 7 dias programados).
  const ranked = active
    .map((h) => ({ id: h.id, name: h.name, emoji: h.emoji, ...rangeTotals([h], curFrom, end) }))
    .filter((h) => h.due >= 7)
    .sort((a, b) => b.pct - a.pct);
  const habits =
    ranked.length >= 2 && ranked[0].pct > ranked[ranked.length - 1].pct
      ? { strongest: ranked[0], weakest: ranked[ranked.length - 1] }
      : null;

  return { comparison, weekday, habits };
}

/** Primeiro dia que conta para o hábito (início, ou um check retroativo anterior). */
export function firstDay(h: DayHabit, today: string): string {
  const first = [...h.done].sort()[0];
  // "1970-01-01" é o valor padrão de hábitos sem data de início registrada.
  if (h.createdAt === "1970-01-01") return first ?? today;
  return first && first < h.createdAt ? first : h.createdAt;
}
