import { describe, expect, it } from "vitest";
import { addDays, dayStreak, habitXp, xpEvents } from "./game.js";
import { buildInsights, firstDay, rangeTotals, weekdayStats, weeklySeries, type InsightHabit } from "./insights.js";

const ALL = 127;
const TODAY = "2026-12-01"; // terça-feira
const range = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, -i));
const mk = (id: string, days: string[], createdAt = "2026-01-01", weekdays = ALL): InsightHabit => ({
  id, name: id, emoji: "✅", weekdays, createdAt, done: new Set(days),
});

describe("XP por data", () => {
  it("a soma dos eventos é igual ao XP do hábito (com bônus)", () => {
    const done = new Set(range(TODAY, 10));
    const events = xpEvents(done, ALL);
    expect(events.reduce((s, e) => s + e.xp, 0)).toBe(habitXp(done, ALL));
    expect(events.map((e) => e.xp)).toEqual([10, 10, 10, 10, 10, 10, 15, 15, 15, 15]);
  });
});

describe("check anterior à criação", () => {
  const h = mk("a", ["2026-11-20", TODAY], TODAY);
  it("conta o dia marcado, sem penalizar os outros dias anteriores", () => {
    expect(rangeTotals([h], "2026-11-15", TODAY)).toMatchObject({ due: 2, done: 2, pct: 100 });
  });
  it("vale também para a sequência do dia", () => {
    const back = mk("b", [TODAY, addDays(TODAY, -1)], TODAY);
    expect(dayStreak([back], TODAY)).toBe(2);
  });
  it("firstDay considera o check retroativo e ignora o padrão 1970", () => {
    expect(firstDay(h, TODAY)).toBe("2026-11-20");
    expect(firstDay(mk("c", ["2026-11-25"], "1970-01-01"), TODAY)).toBe("2026-11-25");
    expect(firstDay(mk("d", [], "1970-01-01"), TODAY)).toBe(TODAY);
  });
});

describe("séries semanais", () => {
  const h = mk("a", range(TODAY, 10), "2026-11-01");
  const weeks = weeklySeries([h], [h], TODAY);

  it("devolve 12 semanas começando no domingo, a última em andamento", () => {
    expect(weeks).toHaveLength(12);
    expect(weeks[11]).toMatchObject({ from: "2026-11-29", to: TODAY, due: 3, done: 3, current: true });
    expect(weeks[10]).toMatchObject({ from: "2026-11-22", to: "2026-11-28", due: 7, done: 7, current: false });
  });
  it("XP acumulado termina no total e os ganhos somam o total", () => {
    const total = habitXp(h.done, ALL);
    expect(weeks[11].xpTotal).toBe(total);
    expect(weeks.reduce((s, w) => s + w.xpGained, 0)).toBe(total);
  });
  it("hábitos arquivados contam no XP mas não no cumprimento", () => {
    const w = weeklySeries([], [h], TODAY);
    expect(w[11].due).toBe(0);
    expect(w[11].xpTotal).toBeGreaterThan(0);
  });
});

describe("dia da semana", () => {
  it("separa o cumprimento por dia", () => {
    const mondays = ["2026-11-30", "2026-11-23", "2026-11-16"];
    const stats = weekdayStats([mk("a", mondays, "2026-11-01")], "2026-11-10", "2026-11-30");
    expect(stats[1]).toMatchObject({ days: 3, done: 3, pct: 100 });
    expect(stats[2].pct).toBe(0);
  });
});

describe("insights", () => {
  it("sem histórico suficiente não inventa nada", () => {
    const h = mk("a", [TODAY], TODAY);
    expect(buildInsights([h], [h], TODAY)).toEqual({ comparison: null, weekday: null, habits: null });
  });

  it("compara os últimos 30 dias com os 30 anteriores, sem contar hoje", () => {
    const yesterday = addDays(TODAY, -1);
    const forte = mk("forte", range(yesterday, 30), "2026-09-01");
    const fraco = mk("fraco", range(yesterday, 3), "2026-09-01");
    const r = buildInsights([forte, fraco], [forte, fraco], TODAY);
    expect(r.comparison).toMatchObject({ currentPct: 55, previousPct: 0, delta: 55, xpPrevious: 0 });
    expect(r.habits?.strongest).toMatchObject({ id: "forte", pct: 100 });
    expect(r.habits?.weakest).toMatchObject({ id: "fraco", pct: 10 });
  });

  it("aponta o melhor e o pior dia da semana", () => {
    const mondays = Array.from({ length: 8 }, (_, i) => addDays("2026-11-30", -7 * i));
    const r = buildInsights([mk("a", mondays, "2026-09-01")], [], TODAY);
    expect(r.weekday?.best).toMatchObject({ weekday: 1 });
    expect(r.weekday?.worst.pct).toBe(0);
  });
});
