import { MessageRole, type Conversation, type Message } from "@prisma/client";
import { prisma } from "../db/prisma";

export type ConversationWithCharacter = Conversation & {
  character: {
    id: string;
    name: string;
    avatar: string | null;
  };
};

export class ChatEngine {
  async listConversations(userId: string): Promise<ConversationWithCharacter[]> {
    return prisma.conversation.findMany({
      where: { userId },
      include: {
        character: {
          select: {
            id: true,
            name: true,
            avatar: true,
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  }

  async createConversation(userId: string, characterId: string, title?: string): Promise<Conversation> {
    const character = await prisma.character.findFirst({
      where: {
        id: characterId,
        OR: [{ userId }, { isBuiltin: true }],
      },
      select: {
        name: true,
      },
    });

    if (!character) {
      throw new Error("Character not found");
    }

    return prisma.conversation.create({
      data: {
        userId,
        characterId,
        title: title?.trim() || `Chat with ${character.name}`,
      },
    });
  }

  async getMessages(userId: string, conversationId: string): Promise<Message[]> {
    await this.ensureConversationOwnership(userId, conversationId);

    return prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: "asc" },
    });
  }

  async sendUserMessage(userId: string, conversationId: string, content: string): Promise<{ userMessage: Message; assistantMessage: Message }> {
    const conversation = await this.ensureConversationOwnership(userId, conversationId);

    const [userMessage, assistantMessage] = await prisma.$transaction(async (tx) => {
      const userMsg = await tx.message.create({
        data: {
          conversationId,
          role: MessageRole.USER,
          content,
        },
      });

      const assistantReply = await this.generateAssistantReply(conversation.characterId, content);
      const assistantMsg = await tx.message.create({
        data: {
          conversationId,
          role: MessageRole.ASSISTANT,
          content: assistantReply.text,
          characterName: assistantReply.characterName,
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: {
          updatedAt: new Date(),
        },
      });

      return [userMsg, assistantMsg];
    });

    return { userMessage, assistantMessage };
  }

  private async ensureConversationOwnership(userId: string, conversationId: string): Promise<Conversation> {
    const conversation = await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    return conversation;
  }

  private async generateAssistantReply(characterId: string, userContent: string): Promise<{ text: string; characterName: string }> {
    const character = await prisma.character.findUnique({
      where: { id: characterId },
      select: { name: true, firstMessage: true, personality: true },
    });

    const characterName = character?.name ?? "Assistant";
    const text = character?.firstMessage
      ? `${character.firstMessage}\n\n(Responding to your message: ${userContent})`
      : `${characterName}: I heard you say "${userContent}".`;

    return { text, characterName };
  }
}

export const chatEngine = new ChatEngine();