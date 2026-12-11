import { randomInt } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { addDays, dayStreak } from "../game.js";
import {
  authenticate, completion, dateSchema, daySummary, habitView, heatmap, loadHabits, publicUser, sharesGroup, toDayHabits, totalXp, uid,
} from "../lib.js";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem caracteres ambíguos (0/O, 1/I)
const makeCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

const createBody = z.object({ name: z.string().trim().min(1).max(40) });
const joinBody = z.object({ code: z.string().trim().toUpperCase().length(6) });
const todayQuery = z.object({ today: dateSchema });

async function isMember(userId: string, groupId: string) {
  return (await prisma.groupMember.findUnique({ where: { userId_groupId: { userId, groupId } } })) !== null;
}

export default async function groupRoutes(app: FastifyInstance) {
  // Prévia pública do convite: permite mostrar "Entrar no grupo X" antes do login.
  app.get("/invite/:code", async (req, reply) => {
    const { code } = req.params as { code: string };
    const group = await prisma.group.findUnique({
      where: { inviteCode: code.toUpperCase() },
      include: { _count: { select: { members: true } } },
    });
    if (!group) return reply.code(404).send({ error: "Convite inválido" });
    return { name: group.name, members: group._count.members };
  });

  app.register(async (priv) => {
    priv.addHook("preHandler", authenticate);

    priv.get("/", async (req) => {
      const rows = await prisma.groupMember.findMany({
        where: { userId: uid(req) },
        include: { group: { include: { _count: { select: { members: true } } } } },
      });
      return rows.map((r) => ({
        id: r.group.id,
        name: r.group.name,
        inviteCode: r.group.inviteCode,
        members: r.group._count.members,
        role: r.role,
      }));
    });

    priv.post("/", async (req, reply) => {
      const body = createBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ error: "Dê um nome ao grupo" });
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const group = await prisma.group.create({
            data: {
              name: body.data.name,
              inviteCode: makeCode(),
              members: { create: { userId: uid(req), role: "owner" } },
            },
          });
          return reply.code(201).send({ id: group.id, inviteCode: group.inviteCode });
        } catch {
          // colisão rara do código de convite: tenta de novo
        }
      }
      return reply.code(500).send({ error: "Não foi possível criar o grupo" });
    });

    priv.post("/join", async (req, reply) => {
      const body = joinBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ error: "Código inválido" });
      const group = await prisma.group.findUnique({ where: { inviteCode: body.data.code } });
      if (!group) return reply.code(404).send({ error: "Convite inválido" });
      await prisma.groupMember.upsert({
        where: { userId_groupId: { userId: uid(req), groupId: group.id } },
        create: { userId: uid(req), groupId: group.id },
        update: {},
      });
      return { id: group.id };
    });

    priv.get("/:id", async (req, reply) => {
      const { id } = req.params as { id: string };
      const q = todayQuery.safeParse(req.query);
      if (!q.success) return reply.code(400).send({ error: "Parâmetros inválidos" });
      if (!(await isMember(uid(req), id))) return reply.code(403).send({ error: "Você não faz parte deste grupo" });

      const group = await prisma.group.findUniqueOrThrow({
        where: { id },
        include: { members: { include: { user: true } } },
      });
      const { today } = q.data;
      const members = await Promise.all(
        group.members.map(async (m) => {
          const everything = await loadHabits(m.userId, true); // inclui arquivados (para o XP)
          const habits = everything.filter((h) => !h.archived);
          return {
            ...publicUser(m.user),
            xp: totalXp(everything),
            role: m.role,
            isMe: m.userId === uid(req),
            today: daySummary(habits, today),
            dayStreak: dayStreak(toDayHabits(habits), today),
            weekPct: completion(habits, addDays(today, -6), today),
            habitCount: habits.length,
          };
        }),
      );
      // Ranking por XP total acumulado; empate: melhor semana e depois maior sequência.
      members.sort((a, b) => b.xp - a.xp || b.weekPct - a.weekPct || b.dayStreak - a.dayStreak);
      return { id: group.id, name: group.name, inviteCode: group.inviteCode, members };
    });

    // Visão (somente leitura) dos hábitos de outro membro.
    priv.get("/:id/members/:userId", async (req, reply) => {
      const { id, userId } = req.params as { id: string; userId: string };
      const q = todayQuery.safeParse(req.query);
      if (!q.success) return reply.code(400).send({ error: "Parâmetros inválidos" });
      if (!(await isMember(uid(req), id)) || !(await isMember(userId, id)) || !(await sharesGroup(uid(req), userId))) {
        return reply.code(403).send({ error: "Sem permissão" });
      }
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      const everything = await loadHabits(userId, true);
      const habits = everything.filter((h) => !h.archived);
      const { today } = q.data;
      return {
        user: publicUser(user),
        xp: totalXp(everything),
        dayStreak: dayStreak(toDayHabits(habits), today),
        weekPct: completion(habits, addDays(today, -6), today),
        monthPct: completion(habits, addDays(today, -29), today),
        heatmap: heatmap(habits, today),
        habits: habits.map((h) => habitView(h, today, today)),
      };
    });

    priv.delete("/:id/leave", async (req) => {
      const { id } = req.params as { id: string };
      await prisma.groupMember.deleteMany({ where: { userId: uid(req), groupId: id } });
      // Grupo sem membros é removido.
      if ((await prisma.groupMember.count({ where: { groupId: id } })) === 0) {
        await prisma.group.deleteMany({ where: { id } });
      }
      return { ok: true };
    });
  });
}
