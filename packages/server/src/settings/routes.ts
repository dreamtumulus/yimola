import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma";

const defaultHostName = "伊莫拉";

const hostSoulSchema = z
  .object({
    soulText: z.string().max(6000).optional(),
    hostName: z.string().min(1).max(120).optional(),
  })
  .refine((data) => data.soulText !== undefined || data.hostName !== undefined, {
    message: "At least one of soulText or hostName is required",
  });

const proactiveChatSchema = z.object({
  enabled: z.boolean(),
  frequency: z.enum(["low", "medium", "high"]).default("low"),
  quietStart: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  quietEnd: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

export const settingsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/host-soul", { preHandler: [fastify.authenticate] }, async (request) => {
    const config = await (prisma as any).hostSoulConfig.findUnique({
      where: { userId: request.user.id },
      select: { soulText: true, hostName: true, updatedAt: true },
    });

    return {
      hostSoul: {
        soulText: config?.soulText ?? "",
        hostName: config?.hostName ?? defaultHostName,
        updatedAt: config?.updatedAt ?? null,
      },
    };
  });

  fastify.put("/host-soul", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = hostSoulSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const config = await (prisma as any).hostSoulConfig.upsert({
      where: { userId: request.user.id },
      update: {
        ...(parsed.data.soulText !== undefined ? { soulText: parsed.data.soulText } : {}),
        ...(parsed.data.hostName !== undefined ? { hostName: parsed.data.hostName } : {}),
      },
      create: {
        userId: request.user.id,
        soulText: parsed.data.soulText ?? "",
        hostName: parsed.data.hostName ?? defaultHostName,
      },
      select: {
        soulText: true,
        hostName: true,
        updatedAt: true,
      },
    });

    return { hostSoul: config };
  });

  fastify.get("/proactive-chat", { preHandler: [fastify.authenticate] }, async (request) => {
    const config = await (prisma as any).proactiveChatConfig.findUnique({
      where: { userId: request.user.id },
      select: {
        enabled: true,
        frequency: true,
        quietStart: true,
        quietEnd: true,
        updatedAt: true,
      },
    });

    return {
      proactiveChat: {
        enabled: config?.enabled ?? true,
        frequency: config?.frequency ?? "low",
        quietStart: config?.quietStart ?? "23:00",
        quietEnd: config?.quietEnd ?? "08:00",
        updatedAt: config?.updatedAt ?? null,
      },
    };
  });

  fastify.put("/proactive-chat", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = proactiveChatSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const config = await (prisma as any).proactiveChatConfig.upsert({
      where: { userId: request.user.id },
      update: parsed.data,
      create: {
        userId: request.user.id,
        ...parsed.data,
      },
      select: {
        enabled: true,
        frequency: true,
        quietStart: true,
        quietEnd: true,
        updatedAt: true,
      },
    });

    return { proactiveChat: config };
  });
};
