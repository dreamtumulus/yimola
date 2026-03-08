import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { chatEngine } from "./engine";

const createConversationSchema = z.object({
  characterId: z.string().min(1).optional(),
  title: z.string().min(1).max(120).optional(),
});

const sendMessageSchema = z.object({
  conversationId: z.string().min(1),
  content: z.string().min(1).max(8000),
});

const summonCharacterSchema = z
  .object({
    characterId: z.string().min(1).optional(),
    characterName: z.string().min(1).optional(),
  })
  .refine((data) => Boolean(data.characterId || data.characterName), {
    message: "characterId or characterName is required",
  });

export const chatRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/conversations", { preHandler: [fastify.authenticate] }, async (request) => {
    const conversations = await chatEngine.listConversations(request.user.id);
    return { conversations };
  });

  fastify.post("/conversations", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = createConversationSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    try {
      const conversation = await chatEngine.createConversation(
        request.user.id,
        parsed.data.characterId,
        parsed.data.title,
      );
      return reply.code(201).send({ conversation });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create conversation";
      return reply.code(404).send({ error: message });
    }
  });

  fastify.get("/conversations/:id/messages", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid conversation id" });
    }

    try {
      const messages = await chatEngine.getMessages(request.user.id, params.data.id);
      return { messages };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to fetch messages";
      return reply.code(404).send({ error: message });
    }
  });

  fastify.post("/conversations/:id/summon", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    const body = summonCharacterSchema.safeParse(request.body);
    if (!params.success || !body.success) {
      return reply.code(400).send({ error: "Invalid request" });
    }

    try {
      const conversation = await chatEngine.summonCharacter(request.user.id, params.data.id, body.data);
      return { conversation };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to summon character";
      return reply.code(404).send({ error: message });
    }
  });

  fastify.post("/conversations/:id/dismiss", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const params = z.object({ id: z.string().min(1) }).safeParse(request.params);
    if (!params.success) {
      return reply.code(400).send({ error: "Invalid conversation id" });
    }

    try {
      const conversation = await chatEngine.dismissCharacter(request.user.id, params.data.id);
      return { conversation };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to dismiss character";
      return reply.code(404).send({ error: message });
    }
  });

  fastify.post("/chat/send", { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const parsed = sendMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Invalid request", details: parsed.error.flatten() });
    }

    try {
      const result = await chatEngine.sendUserMessage(
        request.user.id,
        parsed.data.conversationId,
        parsed.data.content,
      );

      return { userMessage: result.userMessage, assistantMessage: result.assistantMessage };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send message";
      return reply.code(404).send({ error: message });
    }
  });
};
