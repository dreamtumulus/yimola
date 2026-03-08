import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db/prisma";
import { OpenAICompatibleClient } from "../agents/ai-client";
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

const autoCompleteSchema = z.object({
  name: z.string().min(1).max(120),
  hint: z.string().max(500).optional(),
});

const autoCompleteResponseSchema = z.object({
  description: z.string().min(200).max(400),
  personality: z.string().min(100).max(200),
  scenario: z.string().min(50).max(100),
  firstMessage: z.string().min(50).max(150),
});

const aiClient = new OpenAICompatibleClient();

function clip(text: string, min: number, max: number): string {
  const normalized = text.trim().replace(/\s+/g, " ");
  if (normalized.length === 0) {
    return "".padEnd(min, "。");
  }
  if (normalized.length >= min && normalized.length <= max) {
    return normalized;
  }
  if (normalized.length > max) {
    return normalized.slice(0, max);
  }

  return normalized + "。".repeat(min - normalized.length);
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      return null;
    }

    try {
      return JSON.parse(match[0]) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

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

  fastify.post("/auto-complete", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = autoCompleteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    const { name, hint } = parsed.data;

    const raw = await aiClient.chat(
      [
        {
          role: "system",
          content: [
            "You generate roleplay character settings as strict JSON.",
            "Infer character type from the provided name.",
            "If a hint is provided, use it as an additional constraint.",
            "Return exactly one JSON object with keys: description, personality, scenario, firstMessage.",
            "description must be 200-400 characters.",
            "personality must be 100-200 characters.",
            "scenario must be 50-100 characters.",
            "firstMessage must be 50-150 characters.",
            "No markdown, no extra text.",
          ].join("\n"),
        },
        {
          role: "user",
          content: `name: ${name}\nhint: ${hint ?? ""}`,
        },
      ],
      { temperature: 0.7, maxTokens: 1200 },
    );

    const json = extractJsonObject(raw);
    if (!json) {
      return reply.code(502).send({ error: "AI response is not valid JSON" });
    }

    const candidate = {
      description: clip(typeof json.description === "string" ? json.description : `${name}是一位形象鲜明的人物。`, 200, 400),
      personality: clip(typeof json.personality === "string" ? json.personality : `${name}有稳定而独特的性格表达。`, 100, 200),
      scenario: clip(typeof json.scenario === "string" ? json.scenario : `你与${name}在一次偶然相遇后开启对话。`, 50, 100),
      firstMessage: clip(
        typeof json.firstMessage === "string" ? json.firstMessage : `你好，我是${name}。很高兴在这里与你见面，愿意先聊聊你今天最想说的事吗？`,
        50,
        150,
      ),
    };

    const validated = autoCompleteResponseSchema.safeParse(candidate);
    if (!validated.success) {
      return reply.code(502).send({ error: "AI response failed validation" });
    }

    return validated.data;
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
