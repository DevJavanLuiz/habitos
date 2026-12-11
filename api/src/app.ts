import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cookie from "@fastify/cookie";
import jwt from "@fastify/jwt";
import fastifyStatic from "@fastify/static";
import Fastify from "fastify";
import authRoutes from "./routes/auth.js";
import groupRoutes from "./routes/groups.js";
import habitRoutes from "./routes/habits.js";
import statsRoutes from "./routes/stats.js";

const here = dirname(fileURLToPath(import.meta.url));

export function buildApp() {
  const envSecret = process.env.JWT_SECRET;
  if (!envSecret || (process.env.NODE_ENV === "production" && envSecret.startsWith("dev-"))) {
    throw new Error("Defina JWT_SECRET com um valor forte em produção");
  }

  const app = Fastify({ logger: process.env.NODE_ENV === "production" });
  app.register(cookie);
  app.register(jwt, { secret: envSecret, cookie: { cookieName: "token", signed: false } });

  app.register(authRoutes, { prefix: "/api/auth" });
  app.register(habitRoutes, { prefix: "/api/habits" });
  app.register(statsRoutes, { prefix: "/api/stats" });
  app.register(groupRoutes, { prefix: "/api/groups" });
  app.get("/api/health", async () => ({ ok: true }));

  // Em produção a própria API serve o front compilado (SPA com fallback para index.html).
  const webDist = resolve(here, process.env.WEB_DIST ?? "../../web/dist");
  if (existsSync(webDist)) {
    app.register(fastifyStatic, { root: webDist });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) return reply.code(404).send({ error: "Não encontrado" });
      return reply.sendFile("index.html");
    });
  }
  return app;
}
