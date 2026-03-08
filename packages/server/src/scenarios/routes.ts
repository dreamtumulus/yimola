import { ScenarioStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma";

const createScenarioSchema = z.object({
  title: z.string().min(1).max(120),
  description: z.string().max(8000).optional(),
  characters: z.array(z.string().min(1)).min(1),
  worldInfo: z.unknown().optional(),
});

const scenarioActionSchema = z.object({
  action: z.string().min(1).max(4000),
  conversationId: z.string().min(1).optional(),
});

export const scenarioRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (request) => {
    const scenarios = await prisma.scenario.findMany({
      where: { userId: request.user.id },
      orderBy: { updatedAt: "desc" },
    });

    return { scenarios };
  });

  fastify.post("/", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = createScenarioSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const scenario = await prisma.scenario.create({
      data: {
        userId: request.user.id,
        title: parsed.data.title,
        description: parsed.data.description,
        characters: parsed.data.characters,
        worldInfo: parsed.data.worldInfo as Prisma.InputJsonValue | undefined,
        status: ScenarioStatus.PAUSED,
      },
    });

    return reply.code(201).send({ scenario });
  });

  fastify.post("/:id/start", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid scenario id" });
    }

    const scenario = await prisma.scenario.findFirst({
      where: { id: params.data.id, userId: request.user.id },
    });

    if (!scenario) {
      return reply.code(404).send({ error: "Scenario not found" });
    }

    const updated = await prisma.scenario.update({
      where: { id: scenario.id },
      data: { status: ScenarioStatus.ACTIVE },
    });

    return { scenario: updated };
  });

  fastify.post("/:id/action", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    const body = scenarioActionSchema.safeParse(request.body);

    if (!params.success || !body.success) {
      return reply.code(400).send({ error: "Invalid request" });
    }

    const scenario = await prisma.scenario.findFirst({
      where: { id: params.data.id, userId: request.user.id },
    });

    if (!scenario) {
      return reply.code(404).send({ error: "Scenario not found" });
    }

    const narration = `Scenario \"${scenario.title}\": ${body.data.action}`;
    return {
      status: scenario.status,
      narration,
      scenario,
      conversationId: body.data.conversationId,
    };
  });
};