import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { prisma } from "./db.js";
import {
  ACHIEVEMENTS, addDays, bestStreak, dayStreak, habitStreak, habitXp, isDue, isScheduled, levelInfo, unlockedAchievements,
  type DayHabit,
} from "./game.js";

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

export interface AuthUser {
  id: string;
}

export async function authenticate(req: FastifyRequest, reply: FastifyReply) {
  try {
    await req.jwtVerify();
  } catch {
    return reply.code(401).send({ error: "Não autenticado" });
  }
}

export function uid(req: FastifyRequest): string {
  return (req.user as AuthUser).id;
}

export function publicUser(u: { id: string; name: string; email?: string; avatarEmoji: string }, withEmail = false) {
  return { id: u.id, name: u.name, avatarEmoji: u.avatarEmoji, ...(withEmail ? { email: u.email } : {}) };
}

export interface LoadedHabit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  weekdays: number;
  order: number;
  archived: boolean;
  createdAt: string;
  done: Set<string>;
}

/** Carrega os hábitos ativos de um usuário com o conjunto de dias feitos de cada um. */
export async function loadHabits(userId: string, includeArchived = false): Promise<LoadedHabit[]> {
  const habits = await prisma.habit.findMany({
    where: { userId, ...(includeArchived ? {} : { archived: false }) },
    include: { checkins: { select: { date: true } } },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
  return habits.map((h) => ({
    id: h.id,
    name: h.name,
    emoji: h.emoji,
    color: h.color,
    weekdays: h.weekdays,
    order: h.order,
    archived: h.archived,
    createdAt: h.startDate,
    done: new Set(h.checkins.map((c) => c.date)),
  }));
}

export function habitView(h: LoadedHabit, date: string, today: string) {
  const xp = habitXp(h.done, h.weekdays);
  return {
    id: h.id,
    name: h.name,
    emoji: h.emoji,
    color: h.color,
    weekdays: h.weekdays,
    scheduled: isScheduled(h.weekdays, date),
    done: h.done.has(date),
    streak: habitStreak(h.done, h.weekdays, today),
    bestStreak: bestStreak(h.done, h.weekdays),
    totalChecks: h.done.size,
    level: levelInfo(xp),
  };
}

/**
 * XP total acumulado (base do ranking do grupo): soma o XP de TODOS os hábitos, inclusive os
 * arquivados, para o XP já conquistado não sumir quando alguém arquiva um hábito.
 */
export function totalXp(habits: LoadedHabit[]): number {
  return habits.reduce((sum, h) => sum + habitXp(h.done, h.weekdays), 0);
}

export function toDayHabits(habits: LoadedHabit[]): DayHabit[] {
  return habits.map((h) => ({ weekdays: h.weekdays, createdAt: h.createdAt, done: h.done }));
}

/** Resumo do dia: quantos hábitos estavam programados e quantos foram feitos. */
export function daySummary(habits: LoadedHabit[], date: string) {
  const due = habits.filter((h) => isDue(h, date));
  return { due: due.length, done: due.filter((h) => h.done.has(date)).length };
}

/** % de cumprimento entre duas datas (inclusive), considerando só dias programados. */
export function completion(habits: LoadedHabit[], from: string, to: string): number {
  let due = 0;
  let done = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = daySummary(habits, d);
    due += s.due;
    done += s.done;
  }
  return due === 0 ? 0 : Math.round((done / due) * 100);
}

export function heatmap(habits: LoadedHabit[], today: string, days = 120) {
  const out: { date: string; due: number; done: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    out.push({ date, ...daySummary(habits, date) });
  }
  return out;
}

export async function achievementsFor(userId: string, habits: LoadedHabit[], today: string) {
  const memberships = await prisma.groupMember.count({ where: { userId } });
  const ids = unlockedAchievements({
    totalChecks: habits.reduce((n, h) => n + h.done.size, 0),
    bestHabitStreak: Math.max(0, ...habits.map((h) => bestStreak(h.done, h.weekdays))),
    dayStreak: dayStreak(toDayHabits(habits), today),
    inGroup: memberships > 0,
  });
  return ids;
}

export function achievementList(unlocked: string[]) {
  return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: unlocked.includes(a.id) }));
}

/** Autorização: só quem divide ao menos um grupo pode ver os dados do outro. */
export async function sharesGroup(a: string, b: string): Promise<boolean> {
  if (a === b) return true;
  const mine = await prisma.groupMember.findMany({ where: { userId: a }, select: { groupId: true } });
  if (mine.length === 0) return false;
  const common = await prisma.groupMember.count({
    where: { userId: b, groupId: { in: mine.map((m) => m.groupId) } },
  });
  return common > 0;
}
