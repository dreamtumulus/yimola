import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import type { WebSocket } from "ws";
import { Server as SocketIOServer } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import { chatEngine } from "../chat/engine";

const inboundEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("join_conversation"),
    conversationId: z.string().min(1),
  }),
  z.object({
    type: z.literal("send_message"),
    conversationId: z.string().min(1),
    content: z.string().min(1).max(8000),
  }),
  z.object({
    type: z.literal("summon_character"),
    conversationId: z.string().min(1),
    characterId: z.string().min(1).optional(),
    characterName: z.string().min(1).optional(),
  }),
  z.object({
    type: z.literal("dismiss_character"),
    conversationId: z.string().min(1),
  }),
]);

type WsClientState = {
  userId: string;
  activeConversationId?: string;
};

function sendWs(ws: WebSocket, payload: unknown): void {
  ws.send(JSON.stringify(payload));
}

async function resolveUserIdFromToken(fastify: FastifyInstance, token: string): Promise<string> {
  const decoded = await fastify.jwt.verify<{ id: string; email: string }>(token);
  if (!decoded.id) {
    throw new Error("Invalid token payload");
  }
  return decoded.id;
}

function parseMessage(raw: string): z.infer<typeof inboundEventSchema> {
  const parsedJson = JSON.parse(raw) as unknown;
  const parsed = inboundEventSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new Error("Invalid websocket event payload");
  }
  return parsed.data;
}

export const wsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/ws", { websocket: true }, async (ws: WebSocket, request) => {
    try {
      const headerToken = request.headers.authorization?.replace("Bearer ", "");
      const queryToken =
        typeof request.query === "object" && request.query !== null
          ? (request.query as Record<string, unknown>).token
          : undefined;
      const token = headerToken || (typeof queryToken === "string" ? queryToken : undefined);

      if (!token) {
        sendWs(ws, { type: "error", error: "Missing auth token" });
        ws.close();
        return;
      }

      const state: WsClientState = { userId: await resolveUserIdFromToken(fastify, token) };
      sendWs(ws, { type: "connected", requestId: uuidv4() });

      ws.on("message", async (raw: Buffer | string) => {
        try {
          const message = parseMessage(raw.toString());

          if (message.type === "join_conversation") {
            state.activeConversationId = message.conversationId;
            const history = await chatEngine.getMessages(state.userId, message.conversationId);
            sendWs(ws, {
              type: "conversation_history",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              messages: history,
            });
            return;
          }

          if (message.type === "send_message") {
            sendWs(ws, {
              type: "host_typing",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              isTyping: true,
            });

            const result = await chatEngine.sendUserMessage(state.userId, message.conversationId, message.content);

            sendWs(ws, {
              type: "intent_detected",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              intent: result.intent,
            });

            if (result.characterResponse) {
              sendWs(ws, {
                type: "character_typing",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                characterName: result.characterResponse.characterName,
                isTyping: true,
              });

              sendWs(ws, {
                type: "character_response",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                message: result.characterResponse,
              });

              sendWs(ws, {
                type: "character_typing",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                characterName: result.characterResponse.characterName,
                isTyping: false,
              });
            }

            if (result.narratorComment) {
              sendWs(ws, {
                type: "narrator_comment",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                comment: result.narratorComment.content,
                message: result.narratorComment,
              });
            }

            if (result.scenarioNarration) {
              sendWs(ws, {
                type: "scenario_narration",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                narration: result.scenarioNarration,
              });
            }

            sendWs(ws, {
              type: "message",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              userMessage: result.userMessage,
              assistantMessage: result.assistantMessage,
              intent: result.intent,
            });

            sendWs(ws, {
              type: "host_typing",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              isTyping: false,
            });
            return;
          }

          if (message.type === "summon_character") {
            if (!message.characterId && !message.characterName) {
              throw new Error("characterId or characterName is required");
            }

            const result = await chatEngine.summonCharacter(state.userId, message.conversationId, {
              characterId: message.characterId,
              characterName: message.characterName,
            });

            sendWs(ws, {
              type: "character_summoned",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              conversation: result.conversation,
            });

            if (result.characterResponse) {
              sendWs(ws, {
                type: "character_response",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                message: result.characterResponse,
              });
            }

            if (result.narratorComment) {
              sendWs(ws, {
                type: "narrator_comment",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                comment: result.narratorComment.content,
                message: result.narratorComment,
              });
            }
            return;
          }

          if (message.type === "dismiss_character") {
            const result = await chatEngine.dismissCharacter(state.userId, message.conversationId);

            sendWs(ws, {
              type: "character_dismissed",
              requestId: uuidv4(),
              conversationId: message.conversationId,
              conversation: result.conversation,
            });

            if (result.narratorComment) {
              sendWs(ws, {
                type: "narrator_comment",
                requestId: uuidv4(),
                conversationId: message.conversationId,
                comment: result.narratorComment.content,
                message: result.narratorComment,
              });
            }
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "WebSocket message error";
          sendWs(ws, { type: "error", requestId: uuidv4(), error: errorMessage });
        }
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "WebSocket initialization failed";
      sendWs(ws, { type: "error", requestId: uuidv4(), error: errorMessage });
      ws.close();
    }
  });
};

export function registerSocketIo(fastify: FastifyInstance): SocketIOServer {
  const io = new SocketIOServer(fastify.server, {
    cors: {
      origin: true,
      credentials: true,
    },
    path: "/socket.io",
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token as string | undefined;
      if (!token) {
        return next(new Error("Missing auth token"));
      }

      const userId = await resolveUserIdFromToken(fastify, token);
      socket.data.userId = userId;
      socket.data.activeConversationId = undefined;
      next();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid auth token";
      next(new Error(message));
    }
  });

  io.on("connection", (socket) => {
    socket.on("join_conversation", async (conversationId: string) => {
      if (!conversationId) {
        socket.emit("error", { message: "conversationId required" });
        return;
      }

      try {
        const history = await chatEngine.getMessages(socket.data.userId as string, conversationId);
        socket.join(conversationId);
        socket.data.activeConversationId = conversationId;
        socket.emit("conversation_history", { conversationId, messages: history });
      } catch (error) {
        socket.emit("error", {
          message: error instanceof Error ? error.message : "Failed to join conversation",
        });
      }
    });

    socket.on("send_message", async (payload: { conversationId: string; content: string }) => {
      const parsed = z
        .object({
          conversationId: z.string().min(1),
          content: z.string().min(1).max(8000),
        })
        .safeParse(payload);

      if (!parsed.success) {
        socket.emit("error", { message: "Invalid payload" });
        return;
      }

      const room = parsed.data.conversationId;

      try {
        io.to(room).emit("host_typing", {
          conversationId: room,
          isTyping: true,
        });

        const result = await chatEngine.sendUserMessage(socket.data.userId as string, room, parsed.data.content);

        io.to(room).emit("intent_detected", {
          conversationId: room,
          intent: result.intent,
        });

        if (result.characterResponse) {
          io.to(room).emit("character_typing", {
            conversationId: room,
            characterName: result.characterResponse.characterName,
            isTyping: true,
          });

          io.to(room).emit("character_response", {
            conversationId: room,
            message: result.characterResponse,
          });

          io.to(room).emit("character_typing", {
            conversationId: room,
            characterName: result.characterResponse.characterName,
            isTyping: false,
          });
        }

        if (result.narratorComment) {
          io.to(room).emit("narrator_comment", {
            conversationId: room,
            comment: result.narratorComment.content,
            message: result.narratorComment,
          });
        }

        if (result.scenarioNarration) {
          io.to(room).emit("scenario_narration", {
            conversationId: room,
            narration: result.scenarioNarration,
          });
        }

        io.to(room).emit("message", {
          conversationId: room,
          userMessage: result.userMessage,
          assistantMessage: result.assistantMessage,
          intent: result.intent,
        });

        io.to(room).emit("host_typing", {
          conversationId: room,
          isTyping: false,
        });
      } catch (error) {
        socket.emit("error", { message: error instanceof Error ? error.message : "Failed to send message" });
      }
    });

    socket.on(
      "summon_character",
      async (payload: { conversationId: string; characterId?: string; characterName?: string }) => {
        const parsed = z
          .object({
            conversationId: z.string().min(1),
            characterId: z.string().min(1).optional(),
            characterName: z.string().min(1).optional(),
          })
          .refine((data) => Boolean(data.characterId || data.characterName), {
            message: "characterId or characterName is required",
          })
          .safeParse(payload);

        if (!parsed.success) {
          socket.emit("error", { message: "Invalid payload" });
          return;
        }

        const room = parsed.data.conversationId;

        try {
          const result = await chatEngine.summonCharacter(socket.data.userId as string, room, {
            characterId: parsed.data.characterId,
            characterName: parsed.data.characterName,
          });

          io.to(room).emit("character_summoned", {
            conversationId: room,
            conversation: result.conversation,
          });

          if (result.characterResponse) {
            io.to(room).emit("character_response", {
              conversationId: room,
              message: result.characterResponse,
            });
          }

          if (result.narratorComment) {
            io.to(room).emit("narrator_comment", {
              conversationId: room,
              comment: result.narratorComment.content,
              message: result.narratorComment,
            });
          }
        } catch (error) {
          socket.emit("error", { message: error instanceof Error ? error.message : "Failed to summon character" });
        }
      },
    );

    socket.on("dismiss_character", async (payload: { conversationId: string }) => {
      const parsed = z
        .object({
          conversationId: z.string().min(1),
        })
        .safeParse(payload);

      if (!parsed.success) {
        socket.emit("error", { message: "Invalid payload" });
        return;
      }

      const room = parsed.data.conversationId;

      try {
        const result = await chatEngine.dismissCharacter(socket.data.userId as string, room);

        io.to(room).emit("character_dismissed", {
          conversationId: room,
          conversation: result.conversation,
        });

        if (result.narratorComment) {
          io.to(room).emit("narrator_comment", {
            conversationId: room,
            comment: result.narratorComment.content,
            message: result.narratorComment,
          });
        }
      } catch (error) {
        socket.emit("error", { message: error instanceof Error ? error.message : "Failed to dismiss character" });
      }
    });
  });

  return io;
}
