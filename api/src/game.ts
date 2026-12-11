// Lógica de gamificação: funções puras, sem acesso a banco.
// Datas sempre no formato YYYY-MM-DD (interpretadas em UTC para evitar problemas de fuso).

export const XP_PER_CHECK = 10;
export const XP_STREAK_BONUS = 5;
export const STREAK_BONUS_FROM = 7;
export const ALL_DAYS = 127;

const DAY_MS = 86_400_000;

export function parseDate(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

export function fmtDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  return fmtDate(new Date(parseDate(s).getTime() + n * DAY_MS));
}

export function isScheduled(weekdays: number, date: string): boolean {
  return (weekdays & (1 << parseDate(date).getUTCDay())) !== 0;
}

/** Último dia programado estritamente antes de `date` (null se a máscara for vazia). */
function prevScheduled(weekdays: number, date: string): string | null {
  if ((weekdays & ALL_DAYS) === 0) return null;
  let d = addDays(date, -1);
  while (!isScheduled(weekdays, d)) d = addDays(d, -1);
  return d;
}

/**
 * Sequência atual de um hábito: dias programados consecutivos feitos, terminando em `today`.
 * Se hoje ainda não foi feito, a sequência não quebra (conta a partir do último dia programado anterior).
 * Dias fora da programação são ignorados.
 */
export function habitStreak(done: Set<string>, weekdays: number, today: string): number {
  if ((weekdays & ALL_DAYS) === 0) return 0;
  let cursor: string | null;
  if (isScheduled(weekdays, today) && !done.has(today)) cursor = prevScheduled(weekdays, today);
  else if (!isScheduled(weekdays, today) && !done.has(today)) cursor = prevScheduled(weekdays, today);
  else cursor = today;
  let streak = 0;
  while (cursor && done.has(cursor)) {
    streak++;
    cursor = prevScheduled(weekdays, cursor);
  }
  return streak;
}

/** Maior sequência já alcançada pelo hábito. */
export function bestStreak(done: Set<string>, weekdays: number): number {
  const sorted = [...done].sort();
  const run = new Map<string, number>();
  let best = 0;
  for (const d of sorted) {
    const prev = prevScheduled(weekdays, d);
    const r = prev && run.has(prev) ? run.get(prev)! + 1 : 1;
    run.set(d, r);
    if (r > best) best = r;
  }
  return best;
}

/** XP ganho em cada data marcada: +10 por check, +5 extra quando a sequência já é >= 7. */
export function xpEvents(done: Set<string>, weekdays: number): { date: string; xp: number }[] {
  const run = new Map<string, number>();
  return [...done].sort().map((date) => {
    const prev = prevScheduled(weekdays, date);
    const r = prev && run.has(prev) ? run.get(prev)! + 1 : 1;
    run.set(date, r);
    return { date, xp: XP_PER_CHECK + (r >= STREAK_BONUS_FROM ? XP_STREAK_BONUS : 0) };
  });
}

/** XP total do hábito. */
export function habitXp(done: Set<string>, weekdays: number): number {
  return xpEvents(done, weekdays).reduce((sum, e) => sum + e.xp, 0);
}

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}

/** XP necessário para ALCANÇAR o nível `level`. */
export function xpForLevel(level: number): number {
  return 50 * (level - 1) ** 2;
}

export interface LevelInfo {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number; // 0..1
}

export function levelInfo(xp: number): LevelInfo {
  const level = levelFromXp(xp);
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    xp,
    level,
    xpIntoLevel: xp - base,
    xpForNext: next - base,
    progress: (xp - base) / (next - base),
  };
}

export interface DayHabit {
  weekdays: number;
  createdAt: string; // YYYY-MM-DD
  done: Set<string>;
}

/**
 * O hábito "contava" nesse dia? A partir do início, valem os dias programados. Antes do início,
 * só conta o dia que foi marcado (retroativo), sem penalizar os outros dias anteriores.
 */
export function isDue(h: DayHabit, date: string): boolean {
  return date >= h.createdAt ? isScheduled(h.weekdays, date) : h.done.has(date);
}

/**
 * Sequência do dia: dias seguidos em que TODOS os hábitos programados foram feitos.
 * Dias sem nenhum hábito programado não quebram a sequência. Hoje incompleto não quebra.
 */
export function dayStreak(habits: DayHabit[], today: string, maxDays = 730): number {
  let streak = 0;
  let day = today;
  for (let i = 0; i < maxDays; i++) {
    const due = habits.filter((h) => isDue(h, day));
    if (due.length > 0) {
      const all = due.every((h) => h.done.has(day));
      if (all) streak++;
      else if (day !== today) break;
    }
    day = addDays(day, -1);
  }
  return streak;
}

export interface Achievement {
  id: string;
  title: string;
  emoji: string;
  description: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_check", title: "Primeiro passo", emoji: "🌱", description: "Marque seu primeiro hábito" },
  { id: "streak_7", title: "Semana de fogo", emoji: "🔥", description: "7 dias de sequência em um hábito" },
  { id: "streak_30", title: "Imparável", emoji: "🏆", description: "30 dias de sequência em um hábito" },
  { id: "checks_100", title: "Centenário", emoji: "💯", description: "100 checks no total" },
  { id: "perfect_week", title: "Semana perfeita", emoji: "⭐", description: "7 dias seguidos com tudo feito" },
  { id: "in_group", title: "Em boa companhia", emoji: "👥", description: "Entre em um grupo" },
];

export interface AchievementInput {
  totalChecks: number;
  bestHabitStreak: number;
  dayStreak: number;
  inGroup: boolean;
}

export function unlockedAchievements(i: AchievementInput): string[] {
  const ids: string[] = [];
  if (i.totalChecks >= 1) ids.push("first_check");
  if (i.bestHabitStreak >= 7) ids.push("streak_7");
  if (i.bestHabitStreak >= 30) ids.push("streak_30");
  if (i.totalChecks >= 100) ids.push("checks_100");
  if (i.dayStreak >= 7) ids.push("perfect_week");
  if (i.inGroup) ids.push("in_group");
  return ids;
}
