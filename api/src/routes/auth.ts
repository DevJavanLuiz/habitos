import bcrypt from "bcryptjs";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { prisma } from "../db.js";
import { authenticate, publicUser, uid } from "../lib.js";

const registerBody = z.object({
  name: z.string().trim().min(1).max(40),
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(6, "A senha precisa ter ao menos 6 caracteres").max(100),
});
const loginBody = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});
const profileBody = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  avatarEmoji: z.string().trim().min(1).max(8).optional(),
});

function issue(app: FastifyInstance, reply: FastifyReply, userId: string) {
  const token = app.jwt.sign({ id: userId }, { expiresIn: "30d" });
  reply.setCookie("token", token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export default async function authRoutes(app: FastifyInstance) {
  app.post("/register", async (req, reply) => {
    const body = registerBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0].message });
    const { name, email, password } = body.data;
    if (await prisma.user.findUnique({ where: { email } })) {
      return reply.code(409).send({ error: "Este e-mail já está cadastrado" });
    }
    const user = await prisma.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 10) },
    });
    issue(app, reply, user.id);
    return publicUser(user, true);
  });

  app.post("/login", async (req, reply) => {
    const body = loginBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "E-mail ou senha inválidos" });
    const user = await prisma.user.findUnique({ where: { email: body.data.email } });
    if (!user || !(await bcrypt.compare(body.data.password, user.passwordHash))) {
      return reply.code(401).send({ error: "E-mail ou senha incorretos" });
    }
    issue(app, reply, user.id);
    return publicUser(user, true);
  });

  app.post("/logout", async (_req, reply) => {
    reply.clearCookie("token", { path: "/" });
    return { ok: true };
  });

  app.get("/me", { preHandler: authenticate }, async (req, reply) => {
    const user = await prisma.user.findUnique({ where: { id: uid(req) } });
    if (!user) return reply.code(401).send({ error: "Não autenticado" });
    return publicUser(user, true);
  });

  app.patch("/me", { preHandler: authenticate }, async (req, reply) => {
    const body = profileBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: body.error.issues[0].message });
    const user = await prisma.user.update({ where: { id: uid(req) }, data: body.data });
    return publicUser(user, true);
  });
}
