import { todayStr } from "./lib/date";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error ?? "Algo deu errado", res.status);
  return data as T;
}

const qs = (o: Record<string, string>) => new URLSearchParams(o).toString();

// ---- Tipos ----
export interface User {
  id: string;
  name: string;
  email?: string;
  avatarEmoji: string;
}

export interface LevelInfo {
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpForNext: number;
  progress: number;
}

export interface HabitView {
  id: string;
  name: string;
  emoji: string;
  color: string;
  weekdays: number;
  scheduled: boolean;
  done: boolean;
  streak: number;
  bestStreak: number;
  totalChecks: number;
  level: LevelInfo;
}

export interface DaySummary {
  due: number;
  done: number;
}

export interface HabitsDay {
  date: string;
  habits: HabitView[];
  summary: DaySummary;
}

export interface ToggleResult {
  habit: HabitView;
  done: boolean;
  xpDelta: number;
  leveledUp: boolean;
  newAchievements: string[];
  summary: DaySummary;
}

export interface HeatDay {
  date: string;
  due: number;
  done: number;
}

export interface Achievement {
  id: string;
  title: string;
  emoji: string;
  description: string;
  unlocked: boolean;
}

export interface WeekPoint {
  from: string;
  to: string;
  due: number;
  done: number;
  pct: number;
  xpGained: number;
  xpTotal: number;
  current: boolean;
}

export interface WeekdayStat {
  weekday: number;
  days: number;
  due: number;
  done: number;
  pct: number;
}

export interface HabitRank {
  id: string;
  name: string;
  emoji: string;
  due: number;
  done: number;
  pct: number;
}

export interface Insights {
  comparison: { currentPct: number; previousPct: number; delta: number; xpCurrent: number; xpPrevious: number } | null;
  weekday: { best: WeekdayStat; worst: WeekdayStat } | null;
  habits: { strongest: HabitRank; weakest: HabitRank } | null;
}

export interface HabitStats {
  habit: HabitView;
  since: string;
  monthPct: number;
  allPct: number;
  heatmap: HeatDay[];
  weekdays: WeekdayStat[];
  weekly: WeekPoint[];
}

export interface MyStats {
  totalXp: number;
  weekly: WeekPoint[];
  insights: Insights;
  dayStreak: number;
  weekPct: number;
  monthPct: number;
  totalChecks: number;
  heatmap: HeatDay[];
  habits: (HabitView & { weekPct: number; monthPct: number })[];
  achievements: Achievement[];
}

export interface GroupSummary {
  id: string;
  name: string;
  inviteCode: string;
  members: number;
  role: string;
}

export interface GroupMemberRow extends User {
  xp: number; // XP total acumulado (base do ranking)
  role: string;
  isMe: boolean;
  today: DaySummary;
  dayStreak: number;
  weekPct: number;
  habitCount: number;
}

export interface GroupDetail {
  id: string;
  name: string;
  inviteCode: string;
  members: GroupMemberRow[];
}

export interface MemberDetail {
  user: User;
  xp: number;
  dayStreak: number;
  weekPct: number;
  monthPct: number;
  heatmap: HeatDay[];
  habits: HabitView[];
}

export interface HabitInput {
  name: string;
  emoji?: string;
  color?: string;
  weekdays?: number;
  today?: string; // só na criação: primeiro dia em que o hábito conta (data local)
}

// ---- Endpoints ----
export const api = {
  me: () => request<User>("GET", "/api/auth/me"),
  register: (b: { name: string; email: string; password: string }) => request<User>("POST", "/api/auth/register", b),
  login: (b: { email: string; password: string }) => request<User>("POST", "/api/auth/login", b),
  logout: () => request<{ ok: true }>("POST", "/api/auth/logout", {}),
  updateMe: (b: { name?: string; avatarEmoji?: string }) => request<User>("PATCH", "/api/auth/me", b),

  habits: (date: string, today: string) => request<HabitsDay>("GET", `/api/habits?${qs({ date, today })}`),
  createHabit: (b: HabitInput) => request<{ id: string }>("POST", "/api/habits", { ...b, today: b.today ?? todayStr() }),
  updateHabit: (id: string, b: Partial<HabitInput>) => request<{ ok: true }>("PATCH", `/api/habits/${id}`, b),
  archiveHabit: (id: string) => request<{ ok: true }>("DELETE", `/api/habits/${id}`),
  reorder: (ids: string[]) => request<{ ok: true }>("POST", "/api/habits/reorder", { ids }),
  toggle: (habitId: string, date: string, today: string) =>
    request<ToggleResult>("POST", "/api/habits/toggle", { habitId, date, today }),

  stats: (today: string) => request<MyStats>("GET", `/api/stats/me?${qs({ today })}`),
  habitStats: (id: string, today: string) => request<HabitStats>("GET", `/api/stats/habits/${id}?${qs({ today })}`),

  groups: () => request<GroupSummary[]>("GET", "/api/groups"),
  createGroup: (name: string) => request<{ id: string; inviteCode: string }>("POST", "/api/groups", { name }),
  joinGroup: (code: string) => request<{ id: string }>("POST", "/api/groups/join", { code }),
  invitePreview: (code: string) => request<{ name: string; members: number }>("GET", `/api/groups/invite/${code}`),
  group: (id: string, today: string) => request<GroupDetail>("GET", `/api/groups/${id}?${qs({ today })}`),
  member: (groupId: string, userId: string, today: string) =>
    request<MemberDetail>("GET", `/api/groups/${groupId}/members/${userId}?${qs({ today })}`),
  leaveGroup: (id: string) => request<{ ok: true }>("DELETE", `/api/groups/${id}/leave`),
};
