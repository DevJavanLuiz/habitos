import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { addDays, dayStreak } from "../game.js";
import { buildInsights, firstDay, rangeTotals, weekdayStats, weeklySeries } from "../insights.js";
import {
  achievementList, achievementsFor, authenticate, completion, dateSchema, habitView, heatmap, loadHabits, toDayHabits,
  totalXp, uid,
} from "../lib.js";

const todayQuery = z.object({ today: dateSchema });

export default async function statsRoutes(app: FastifyInstance) {
  app.addHook("preHandler", authenticate);

  app.get("/me", async (req, reply) => {
    const q = todayQuery.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: "Parâmetros inválidos" });
    const { today } = q.data;
    const everything = await loadHabits(uid(req), true); // arquivados contam só para o XP
    const habits = everything.filter((h) => !h.archived);
    const unlocked = await achievementsFor(uid(req), habits, today);
    const days = toDayHabits(habits);
    return {
      dayStreak: dayStreak(days, today),
      weekPct: completion(habits, addDays(today, -6), today),
      monthPct: completion(habits, addDays(today, -29), today),
      totalChecks: habits.reduce((n, h) => n + h.done.size, 0),
      totalXp: totalXp(everything),
      weekly: weeklySeries(habits, everything, today),
      insights: buildInsights(habits, everything, today),
      heatmap: heatmap(habits, today),
      habits: habits.map((h) => ({
        ...habitView(h, today, today),
        weekPct: completion([h], addDays(today, -6), today),
        monthPct: completion([h], addDays(today, -29), today),
      })),
      achievements: achievementList(unlocked),
    };
  });

  // Detalhe de um hábito do PRÓPRIO usuário.
  app.get("/habits/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const q = todayQuery.safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: "Parâmetros inválidos" });
    const { today } = q.data;
    const habit = (await loadHabits(uid(req))).find((h) => h.id === id);
    if (!habit) return reply.code(404).send({ error: "Hábito não encontrado" });

    const since = firstDay(habit, today);
    // Janela de até um ano para o gráfico por dia da semana.
    const yearAgo = addDays(today, -364);
    return {
      habit: habitView(habit, today, today),
      since,
      monthPct: completion([habit], addDays(today, -29), today),
      allPct: rangeTotals([habit], since, today).pct,
      heatmap: heatmap([habit], today),
      weekdays: weekdayStats([habit], since > yearAgo ? since : yearAgo, today),
      weekly: weeklySeries([habit], [habit], today),
    };
  });
}
