import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Banco isolado só para este teste.
process.env.DATABASE_URL = "file:./test.db";
process.env.JWT_SECRET = "test-secret";

let app: Awaited<ReturnType<typeof import("./app.js").buildApp>>;

const TODAY = "2026-12-01";
const post = (url: string, payload: unknown, cookie?: string) =>
  app.inject({ method: "POST", url, payload: payload as object, headers: cookie ? { cookie } : {} });
const get = (url: string, cookie?: string) => app.inject({ method: "GET", url, headers: cookie ? { cookie } : {} });
const cookieOf = (res: { cookies: { name: string; value: string }[] }) => `token=${res.cookies[0].value}`;

beforeAll(async () => {
  // Começa sempre de um arquivo novo (banco descartável só do teste), sem precisar de reset destrutivo.
  for (const f of ["prisma/test.db", "prisma/test.db-journal"]) rmSync(f, { force: true });
  execSync("npx prisma db push --skip-generate", { stdio: "pipe", env: process.env });
  const { buildApp } = await import("./app.js");
  app = buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  const { prisma } = await import("./db.js");
  await prisma.$disconnect();
  for (const f of ["prisma/test.db", "prisma/test.db-journal"]) rmSync(f, { force: true });
});

describe("fluxo completo", () => {
  let ana = "";
  let bia = "";
  let caio = "";
  let habitId = "";
  let groupId = "";
  let code = "";
  let anaId = "";

  it("cadastra usuários e rejeita e-mail repetido", async () => {
    const a = await post("/api/auth/register", { name: "Ana", email: "ana@x.com", password: "123456" });
    expect(a.statusCode).toBe(200);
    ana = cookieOf(a);
    anaId = a.json().id;
    bia = cookieOf(await post("/api/auth/register", { name: "Bia", email: "bia@x.com", password: "123456" }));
    caio = cookieOf(await post("/api/auth/register", { name: "Caio", email: "caio@x.com", password: "123456" }));
    expect((await post("/api/auth/register", { name: "Ana2", email: "ana@x.com", password: "123456" })).statusCode).toBe(409);
  });

  it("faz login e exige autenticação", async () => {
    expect((await post("/api/auth/login", { email: "ana@x.com", password: "errada" })).statusCode).toBe(401);
    expect((await post("/api/auth/login", { email: "ana@x.com", password: "123456" })).statusCode).toBe(200);
    expect((await get(`/api/habits?date=${TODAY}&today=${TODAY}`)).statusCode).toBe(401);
  });

  it("cria hábito e marca com um toque (XP, nível, desmarcar)", async () => {
    // Criado "hoje" (data local do cliente), mesmo que o relógio UTC do servidor já esteja no dia seguinte.
    const created = await post("/api/habits", { name: "Ler", emoji: "📚", today: "2026-11-01" }, ana);
    expect(created.statusCode).toBe(201);
    habitId = created.json().id;

    const day = await get(`/api/habits?date=${TODAY}&today=${TODAY}`, ana);
    expect(day.json().summary).toEqual({ due: 1, done: 0 });

    // Um hábito criado hoje já conta no próprio dia, e não conta em dias anteriores.
    const fresh = await post("/api/habits", { name: "Água", today: TODAY }, ana);
    const freshId = fresh.json().id;
    expect((await get(`/api/habits?date=${TODAY}&today=${TODAY}`, ana)).json().summary.due).toBe(2);
    expect((await get(`/api/habits?date=2026-11-30&today=${TODAY}`, ana)).json().summary.due).toBe(1);
    await app.inject({ method: "DELETE", url: `/api/habits/${freshId}`, headers: { cookie: ana } });

    const t1 = await post("/api/habits/toggle", { habitId, date: TODAY, today: TODAY }, ana);
    expect(t1.json()).toMatchObject({ done: true, xpDelta: 10, leveledUp: false });
    expect(t1.json().newAchievements).toContain("first_check");

    const t2 = await post("/api/habits/toggle", { habitId, date: TODAY, today: TODAY }, ana);
    expect(t2.json()).toMatchObject({ done: false, xpDelta: -10 });
  });

  it("não deixa marcar dias futuros nem hábito de outra pessoa", async () => {
    expect((await post("/api/habits/toggle", { habitId, date: "2026-12-05", today: TODAY }, ana)).statusCode).toBe(400);
    expect((await post("/api/habits/toggle", { habitId, date: TODAY, today: TODAY }, bia)).statusCode).toBe(404);
  });

  it("sobe de nível ao acumular XP", async () => {
    let leveled = false;
    for (let i = 0; i < 5; i++) {
      const d = `2026-11-${String(27 + i).padStart(2, "0")}`;
      const r = await post("/api/habits/toggle", { habitId, date: d, today: TODAY }, ana);
      leveled ||= r.json().leveledUp;
    }
    expect(leveled).toBe(true);
  });

  it("grupo: só membros se enxergam", async () => {
    const g = await post("/api/groups", { name: "Amigos" }, ana);
    expect(g.statusCode).toBe(201);
    groupId = g.json().id;
    code = g.json().inviteCode;

    expect((await get(`/api/groups/invite/${code}`)).json()).toMatchObject({ name: "Amigos", members: 1 });
    expect((await post("/api/groups/join", { code }, bia)).statusCode).toBe(200);

    const view = await get(`/api/groups/${groupId}/members/${anaId}?today=${TODAY}`, bia);
    expect(view.statusCode).toBe(200);
    expect(view.json().habits[0]).toMatchObject({ name: "Ler" });

    // Caio não está no grupo: não vê o grupo nem os dados da Ana.
    expect((await get(`/api/groups/${groupId}?today=${TODAY}`, caio)).statusCode).toBe(403);
    expect((await get(`/api/groups/${groupId}/members/${anaId}?today=${TODAY}`, caio)).statusCode).toBe(403);

    const list = await get(`/api/groups/${groupId}?today=${TODAY}`, bia);
    expect(list.json().members).toHaveLength(2);
  });

  it("ranking do grupo é por XP total acumulado (inclui hábitos arquivados)", async () => {
    type Row = { id: string; name: string; xp: number };
    const rank = async () => (await get(`/api/groups/${groupId}?today=${TODAY}`, bia)).json().members as Row[];

    // Ana tem 5 checks (50 XP) e Bia ainda não tem nenhum: Ana lidera.
    let rows = await rank();
    expect(rows.map((r) => r.name)).toEqual(["Ana", "Bia"]);
    expect(rows[0].xp).toBe(50);
    expect(rows[1].xp).toBe(0);

    // Bia passa a marcar mais que a Ana: assume a liderança.
    const h = (await post("/api/habits", { name: "Correr", today: "2026-11-01" }, bia)).json().id;
    for (const d of ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"]) {
      await post("/api/habits/toggle", { habitId: h, date: d, today: TODAY }, bia);
    }
    rows = await rank();
    expect(rows.map((r) => r.name)).toEqual(["Bia", "Ana"]);
    expect(rows[0].xp).toBe(75); // 7 checks: 6×10 + 15 (bônus do 7º dia seguido)

    // Arquivar o hábito NÃO apaga o XP já conquistado.
    await app.inject({ method: "DELETE", url: `/api/habits/${h}`, headers: { cookie: bia } });
    expect((await rank())[0]).toMatchObject({ name: "Bia", xp: 75 });

    // A visão do membro mostra o mesmo XP do ranking.
    const bianId = (await rank())[0].id;
    expect((await get(`/api/groups/${groupId}/members/${bianId}?today=${TODAY}`, ana)).json().xp).toBe(75);
  });

  it("detalhe do hábito é só do dono", async () => {
    const mine = await get(`/api/stats/habits/${habitId}?today=${TODAY}`, ana);
    expect(mine.statusCode).toBe(200);
    expect(mine.json()).toMatchObject({ habit: { name: "Ler" } });
    expect(mine.json().weekdays).toHaveLength(7);
    expect(mine.json().weekly).toHaveLength(12);
    // Mesmo no mesmo grupo, outra pessoa não acessa essa rota.
    expect((await get(`/api/stats/habits/${habitId}?today=${TODAY}`, bia)).statusCode).toBe(404);
    expect((await get(`/api/stats/habits/${habitId}?today=${TODAY}`)).statusCode).toBe(401);

    const all = (await get(`/api/stats/me?today=${TODAY}`, ana)).json();
    expect(all.weekly).toHaveLength(12);
    expect(all.totalXp).toBe(all.weekly[11].xpTotal);
    expect(all.insights).toHaveProperty("comparison");
  });

  it("estatísticas pessoais", async () => {
    const s = await get(`/api/stats/me?today=${TODAY}`, ana);
    expect(s.statusCode).toBe(200);
    expect(s.json().heatmap).toHaveLength(120);
    expect(s.json().achievements.find((a: { id: string }) => a.id === "in_group").unlocked).toBe(true);
  });
});
