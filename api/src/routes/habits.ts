import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { ALL_DAYS, levelFromXp, habitXp } from "../game.js";
import { achievementsFor, authenticate, dateSchema, habitView, loadHabits, uid, daySummary } from "../lib.js";

const habitBody = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().trim().min(1).max(8).default("✅"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#7c5cff"),
  weekdays: z.number().int().min(1).max(ALL_DAYS).default(ALL_DAYS),
});
// Na criação, o cliente informa o "hoje" local: é o primeiro dia em que o hábito conta.
const createBody = habitBody.extend({ today: dateSchema.optional() });

const toggleBody = z.object({ habitId: z.string().min(1), date: dateSchema, today: dateSchema });
const reorderBody = z.object({ ids: z.array(z.string()).max(200) });

export default async function habitRoutes(app: FastifyInstance) {
  app.addHook("preHandler", authenticate);

  // Lista os hábitos ativos com o estado de `date`. `today` é a data local do cliente.
  app.get("/", async (req, reply) => {
    const q = z.object({ date: dateSchema, today: dateSchema }).safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: "Parâmetros inválidos" });
    const habits = await loadHabits(uid(req));
    return {
      date: q.data.date,
      habits: habits.map((h) => habitView(h, q.data.date, q.data.today)),
      summary: daySummary(habits, q.data.date),
    };
  });

  app.post("/", async (req, reply) => {
    const body = createBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0].message });
    const { today, ...fields } = body.data;
    const last = await prisma.habit.findFirst({
      where: { userId: uid(req) },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const habit = await prisma.habit.create({
      data: {
        ...fields,
        userId: uid(req),
        order: (last?.order ?? -1) + 1,
        startDate: today ?? new Date().toISOString().slice(0, 10),
      },
    });
    return reply.code(201).send({ id: habit.id });
  });

  app.patch("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const body = habitBody.partial().safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0].message });
    const res = await prisma.habit.updateMany({ where: { id, userId: uid(req) }, data: body.data });
    if (res.count === 0) return reply.code(404).send({ error: "Hábito não encontrado" });
    return { ok: true };
  });

  // "Excluir" arquiva o hábito para preservar o histórico.
  app.delete("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const res = await prisma.habit.updateMany({ where: { id, userId: uid(req) }, data: { archived: true } });
    if (res.count === 0) return reply.code(404).send({ error: "Hábito não encontrado" });
    return { ok: true };
  });

  app.post("/reorder", async (req, reply) => {
    const body = reorderBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Dados inválidos" });
    await prisma.$transaction(
      body.data.ids.map((id, order) => prisma.habit.updateMany({ where: { id, userId: uid(req) }, data: { order } })),
    );
    return { ok: true };
  });

  // Marca ou desmarca (um único toque).
  app.post("/toggle", async (req, reply) => {
    const body = toggleBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "Dados inválidos" });
    const { habitId, date, today } = body.data;
    if (date > today) return reply.code(400).send({ error: "Não é possível marcar dias futuros" });

    const habit = await prisma.habit.findFirst({ where: { id: habitId, userId: uid(req), archived: false } });
    if (!habit) return reply.code(404).send({ error: "Hábito não encontrado" });

    const before = await loadHabits(uid(req));
    const beforeHabit = before.find((h) => h.id === habitId)!;
    const wasDone = beforeHabit.done.has(date);
    const achBefore = await achievementsFor(uid(req), before, today);

    if (wasDone) await prisma.checkin.deleteMany({ where: { habitId, date } });
    else await prisma.checkin.upsert({ where: { habitId_date: { habitId, date } }, create: { habitId, date }, update: {} });

    const after = await loadHabits(uid(req));
    const afterHabit = after.find((h) => h.id === habitId)!;
    const achAfter = await achievementsFor(uid(req), after, today);

    const lvlBefore = levelFromXp(habitXp(beforeHabit.done, beforeHabit.weekdays));
    const view = habitView(afterHabit, date, today);

    return {
      habit: view,
      done: !wasDone,
      xpDelta: habitXp(afterHabit.done, afterHabit.weekdays) - habitXp(beforeHabit.done, beforeHabit.weekdays),
      leveledUp: view.level.level > lvlBefore,
      newAchievements: achAfter.filter((a) => !achBefore.includes(a)),
      summary: daySummary(after, date),
    };
  });
}
