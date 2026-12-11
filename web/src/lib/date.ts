// Datas no formato YYYY-MM-DD, sempre no fuso LOCAL do usuário.

export function toDateStr(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function parse(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return "Hoje";
  if (date === addDays(today, -1)) return "Ontem";
  if (date === addDays(today, 1)) return "Amanhã";
  return parse(date).toLocaleDateString("pt-BR", { weekday: "long" });
}

export function longDate(date: string): string {
  return parse(date).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
}

export const WEEKDAYS_SHORT = ["D", "S", "T", "Q", "Q", "S", "S"];
