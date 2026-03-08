import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { parseSillyTavernCardFromPng, parseSillyTavernCardJson } from "./parser";

const createCharacterSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(4000).optional(),
  personality: z.string().max(4000).optional(),
  scenario: z.string().max(4000).optional(),
  firstMessage: z.string().max(4000).optional(),
  avatar: z.string().url().optional(),
  cardData: z.record(z.string(), z.unknown()).optional(),
  worldInfo: z.unknown().optional(),
  isBuiltin: z.boolean().optional(),
});

const updateCharacterSchema = createCharacterSchema.partial();

const importCharacterSchema = z.object({
  jsonCard: z.unknown().optional(),
  pngBase64: z.string().min(1).optional(),
});

export const characterRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/", { preHandler: [fastify.authenticate] }, async (request) => {
    const characters = await prisma.character.findMany({
      where: {
        OR: [{ userId: request.user.id }, { isBuiltin: true }],
      },
      orderBy: [{ isBuiltin: "desc" }, { updatedAt: "desc" }],
    });

    return { characters };
  });

  fastify.post("/", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = createCharacterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const { cardData, worldInfo, ...rest } = parsed.data;
    const character = await prisma.character.create({
      data: {
        ...rest,
        userId: request.user.id,
        isBuiltin: false,
        cardData: cardData as Prisma.InputJsonValue | undefined,
        worldInfo: worldInfo as Prisma.InputJsonValue | undefined,
      },
    });

    return reply.code(201).send({ character });
  });

  fastify.post("/import", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = importCharacterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const { jsonCard, pngBase64 } = parsed.data;

    let card;
    if (jsonCard) {
      card = parseSillyTavernCardJson(jsonCard);
    } else if (pngBase64) {
      const normalized = pngBase64.includes(",") ? pngBase64.split(",").at(-1) ?? "" : pngBase64;
      card = parseSillyTavernCardFromPng(Buffer.from(normalized, "base64"));
    } else {
      return reply.code(400).send({ error: "Provide either jsonCard or pngBase64" });
    }

    const character = await prisma.character.create({
      data: {
        userId: request.user.id,
        name: card.name,
        description: card.description,
        personality: card.personality,
        scenario: card.scenario,
        firstMessage: card.firstMessage,
        avatar: card.avatar,
        cardData: card.cardData as Prisma.InputJsonValue | undefined,
        worldInfo: card.worldInfo as Prisma.InputJsonValue | undefined,
      },
    });

    return reply.code(201).send({ character });
  });

  fastify.put("/:id", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    const parsed = updateCharacterSchema.safeParse(request.body);

    if (!params.success || !parsed.success) {
      return reply.code(400).send({ error: "Invalid request" });
    }

    const existing = await prisma.character.findFirst({
      where: { id: params.data.id, userId: request.user.id },
      select: { id: true },
    });

    if (!existing) {
      return reply.code(404).send({ error: "Character not found" });
    }

    const { cardData, worldInfo, ...rest } = parsed.data;
    const character = await prisma.character.update({
      where: { id: params.data.id },
      data: {
        ...rest,
        cardData: cardData as Prisma.InputJsonValue | undefined,
        worldInfo: worldInfo as Prisma.InputJsonValue | undefined,
      },
    });

    return { character };
  });

  fastify.delete("/:id", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid id" });
    }

    const existing = await prisma.character.findFirst({
      where: { id: params.data.id, userId: request.user.id },
      select: { id: true },
    });

    if (!existing) {
      return reply.code(404).send({ error: "Character not found" });
    }

    await prisma.character.delete({ where: { id: params.data.id } });
    return reply.code(204).send();
  });
};