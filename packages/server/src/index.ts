import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import websocket from "@fastify/websocket";
import { authRoutes } from "./auth/routes";
import { chatRoutes } from "./chat/routes";
import { characterRoutes } from "./characters/routes";
import { prisma } from "./db/prisma";
import { ProactiveScheduler } from "./proactive/scheduler";
import { scenarioRoutes } from "./scenarios/routes";
import { settingsRoutes } from "./settings/routes";
import { registerSocketIo, wsRoutes } from "./ws/handler";

const app = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
  },
});

async function buildServer() {
  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET ?? "change-this-in-production",
  });

  await app.register(websocket);

  app.decorate("authenticate", async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await request.jwtVerify();
    } catch {
      reply.code(401).send({ error: "Unauthorized" });
    }
  });

  await app.register(authRoutes, { prefix: "/api/auth" });
  await app.register(characterRoutes, { prefix: "/api/characters" });
  await app.register(chatRoutes, { prefix: "/api" });
  await app.register(settingsRoutes, { prefix: "/api/settings" });
  await app.register(scenarioRoutes, { prefix: "/api/scenarios" });
  await app.register(wsRoutes);

  const io = registerSocketIo(app);
  const proactiveScheduler = new ProactiveScheduler(io);
  proactiveScheduler.start();

  app.get("/api/health", async () => ({ status: "ok" }));

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
    reply.code(statusCode).send({ error: (error as Error).message || "Internal server error" });
  });

  const gracefulShutdown = async () => {
    proactiveScheduler.stop();
    await app.close();
    await prisma.$disconnect();
  };

  process.once("SIGINT", () => {
    void gracefulShutdown();
  });

  process.once("SIGTERM", () => {
    void gracefulShutdown();
  });

  return app;
}

async function start() {
  const server = await buildServer();
  const port = Number(process.env.PORT ?? "3001");
  const host = process.env.HOST ?? "0.0.0.0";

  try {
    await server.listen({ port, host });
    server.log.info(`Server listening on ${host}:${port}`);
    server.log.info("WebSocket endpoint available at /ws");
  } catch (error) {
    server.log.error(error);
    process.exit(1);
  }
}

void start();
