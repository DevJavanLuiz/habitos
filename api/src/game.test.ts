import { describe, expect, it } from "vitest";
import {
  addDays, bestStreak, dayStreak, habitStreak, habitXp, isScheduled, levelFromXp, levelInfo, unlockedAchievements,
} from "./game.js";

const ALL = 127;
// 2026-12-01 é uma terça-feira (getUTCDay = 2)
const TODAY = "2026-12-01";
const range = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, -i));

describe("agenda", () => {
  it("lê a máscara de dias da semana", () => {
    expect(isScheduled(ALL, TODAY)).toBe(true);
    expect(isScheduled(1 << 2, TODAY)).toBe(true); // só terça
    expect(isScheduled(1 << 3, TODAY)).toBe(false); // só quarta
  });
});

describe("sequência do hábito", () => {
  it("conta dias consecutivos até hoje", () => {
    expect(habitStreak(new Set(range(TODAY, 5)), ALL, TODAY)).toBe(5);
  });
  it("hoje pendente não quebra a sequência", () => {
    expect(habitStreak(new Set(range(addDays(TODAY, -1), 3)), ALL, TODAY)).toBe(3);
  });
  it("um dia perdido quebra a sequência", () => {
    const done = new Set([TODAY, addDays(TODAY, -2), addDays(TODAY, -3)]);
    expect(habitStreak(done, ALL, TODAY)).toBe(1);
  });
  it("dias fora da programação não quebram", () => {
    // só seg(1), qua(3), sex(5). 2026-11-30 seg, 2026-11-27 sex, 2026-11-25 qua
    const wd = (1 << 1) | (1 << 3) | (1 << 5);
    const done = new Set(["2026-11-30", "2026-11-27", "2026-11-25"]);
    expect(habitStreak(done, wd, TODAY)).toBe(3);
  });
  it("sem nenhum check é zero", () => {
    expect(habitStreak(new Set(), ALL, TODAY)).toBe(0);
  });
  it("calcula a melhor sequência", () => {
    const done = new Set([...range("2026-11-10", 4), ...range("2026-11-25", 9)]);
    expect(bestStreak(done, ALL)).toBe(9);
  });
});

describe("XP e nível do hábito", () => {
  it("10 XP por check", () => {
    expect(habitXp(new Set(range(TODAY, 3)), ALL)).toBe(30);
  });
  it("bônus de +5 a partir do 7º dia seguido", () => {
    // 7 dias: 6 checks × 10 + 1 check × 15 = 75
    expect(habitXp(new Set(range(TODAY, 7)), ALL)).toBe(75);
  });
  it("desmarcar devolve o XP", () => {
    const done = new Set(range(TODAY, 3));
    const before = habitXp(done, ALL);
    done.delete(TODAY);
    expect(before - habitXp(done, ALL)).toBe(10);
  });
  it("calcula o nível", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(49)).toBe(1);
    expect(levelFromXp(50)).toBe(2);
    expect(levelFromXp(199)).toBe(2);
    expect(levelFromXp(200)).toBe(3);
  });
  it("detecta subida de nível ao marcar", () => {
    const done = new Set(range(addDays(TODAY, -1), 4)); // 40 XP, nível 1
    const before = levelFromXp(habitXp(done, ALL));
    done.add(TODAY); // 50 XP
    expect(levelFromXp(habitXp(done, ALL))).toBe(before + 1);
  });
  it("progresso dentro do nível", () => {
    const info = levelInfo(125); // nível 2: base 50, próximo 200
    expect(info.level).toBe(2);
    expect(info.xpIntoLevel).toBe(75);
    expect(info.xpForNext).toBe(150);
    expect(info.progress).toBeCloseTo(0.5);
  });
});

describe("sequência do dia", () => {
  const mk = (days: string[], wd = ALL) => ({ weekdays: wd, createdAt: "2026-01-01", done: new Set(days) });
  it("conta dias com tudo feito", () => {
    const a = mk(range(TODAY, 4));
    const b = mk(range(TODAY, 4));
    expect(dayStreak([a, b], TODAY)).toBe(4);
  });
  it("um hábito faltando quebra o dia", () => {
    const a = mk(range(TODAY, 4));
    const b = mk([TODAY, addDays(TODAY, -2)]);
    expect(dayStreak([a, b], TODAY)).toBe(1);
  });
  it("hoje incompleto não zera", () => {
    const a = mk(range(addDays(TODAY, -1), 3));
    expect(dayStreak([a], TODAY)).toBe(3);
  });
  it("ignora hábitos criados depois do dia", () => {
    const a = mk(range(TODAY, 3));
    const b = { weekdays: ALL, createdAt: TODAY, done: new Set([TODAY]) };
    expect(dayStreak([a, b], TODAY)).toBe(3);
  });
});

describe("conquistas", () => {
  it("desbloqueia conforme os critérios", () => {
    expect(unlockedAchievements({ totalChecks: 0, bestHabitStreak: 0, dayStreak: 0, inGroup: false })).toEqual([]);
    const all = unlockedAchievements({ totalChecks: 100, bestHabitStreak: 30, dayStreak: 7, inGroup: true });
    expect(all).toHaveLength(6);
  });
});
