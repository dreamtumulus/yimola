import { MessageRole, type Character, type Conversation, type Message } from "@prisma/client";
import { prisma } from "../db/prisma";
import { orchestrator, type UserIntent } from "../agents/orchestrator";

export type ConversationWithCharacter = Conversation & {
  character: {
    id: string;
    name: string;
    avatar: string | null;
  } | null;
};

export type SendMessageResult = {
  userMessage: Message;
  assistantMessage: Message;
  intent: UserIntent;
  characterResponse?: Message;
  scenarioNarration?: Message;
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

  async createConversation(userId: string, characterId?: string, title?: string): Promise<Conversation> {
    let charName = "Yimola";

    if (characterId) {
      const character = await prisma.character.findFirst({
        where: {
          id: characterId,
          OR: [{ userId }, { isBuiltin: true }],
        },
        select: { name: true },
      });

      if (!character) {
        throw new Error("Character not found");
      }
      charName = character.name;
    }

    return prisma.conversation.create({
      data: {
        userId,
        characterId: characterId ?? null,
        title: title?.trim() || `与 ${charName} 的对话`,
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

  async sendUserMessage(userId: string, conversationId: string, content: string): Promise<SendMessageResult> {
    const conversation = await this.ensureConversationOwnership(userId, conversationId);

    const userMessage = await prisma.message.create({
      data: {
        conversationId,
        role: MessageRole.USER,
        content,
      },
    });

    const intent = orchestrator.parseUserIntent(content);
    const outcome = await this.resolveIntent(userId, conversation, content, intent);

    const createdMessages = await prisma.$transaction(async (tx) => {
      const assistantMessage = await tx.message.create({
        data: {
          conversationId,
          role: MessageRole.ASSISTANT,
          content: outcome.hostResponse,
          characterName: "Host",
        },
      });

      const characterResponse = outcome.characterResponse
        ? await tx.message.create({
            data: {
              conversationId,
              role: MessageRole.ASSISTANT,
              content: outcome.characterResponse.content,
              characterName: outcome.characterResponse.characterName,
            },
          })
        : undefined;

      const scenarioNarration = outcome.scenarioNarration
        ? await tx.message.create({
            data: {
              conversationId,
              role: MessageRole.NARRATOR,
              content: outcome.scenarioNarration,
              characterName: "Narrator",
            },
          })
        : undefined;

      await tx.conversation.update({
        where: { id: conversationId },
        data: {
          updatedAt: new Date(),
        },
      });

      return {
        assistantMessage,
        characterResponse,
        scenarioNarration,
      };
    });

    return {
      userMessage,
      assistantMessage: createdMessages.assistantMessage,
      characterResponse: createdMessages.characterResponse,
      scenarioNarration: createdMessages.scenarioNarration,
      intent,
    };
  }

  private async resolveIntent(
    userId: string,
    conversation: Conversation,
    content: string,
    intent: UserIntent,
  ): Promise<{
    hostResponse: string;
    characterResponse?: { content: string; characterName: string };
    scenarioNarration?: string;
  }> {
    if (intent.type === "create_character") {
      const query = intent.characterName ?? intent.query ?? content;
      const created = await orchestrator.searchAndCreateCharacter(query, userId);

      return {
        hostResponse: [
          `主人，角色 ${created.character.name} 已创建。`,
          created.sourceSummary ? `参考资料：${created.sourceSummary.slice(0, 240)}` : "",
          `我还需要你确认：${created.clarifyingQuestions.join(" ")}`,
        ]
          .filter((line) => line.length > 0)
          .join("\n"),
      };
    }

    if (intent.type === "summon_character") {
      const character = await this.findCharacterForUser(userId, intent.characterName);
      const characterReply = await orchestrator.invokeCharacterAgent(character.id, content, conversation.id);
      const hostCommentary = await orchestrator.chatAsHost(`请用一句简短旁白点评${characterReply.name}刚才的语气：${characterReply.response}`);

      return {
        hostResponse: orchestrator.formatHostResponse(characterReply.name, characterReply.response, hostCommentary),
        characterResponse: {
          content: characterReply.response,
          characterName: characterReply.name,
        },
      };
    }

    if (intent.type === "start_scenario") {
      const scenarioCharacters = await this.loadScenarioCharacters(userId, conversation.characterId);
      const session = orchestrator.getScenarioEngine().startScenario({
        sessionId: conversation.id,
        title: `Scenario ${conversation.id.slice(-6)}`,
        description: "用户发起的即时剧本。",
        characters: scenarioCharacters,
      });
      const narration = await orchestrator.getScenarioEngine().narrateScene(session.id);

      return {
        hostResponse: "主人，剧本已开始，我将担任旁白与调度。",
        scenarioNarration: narration,
      };
    }

    if (intent.type === "scenario_action") {
      const session = orchestrator.getScenarioEngine().getSession(conversation.id);
      if (!session) {
        return {
          hostResponse: "主人，当前还没有活动剧本。你可以先说“开始剧本”。",
        };
      }

      const narration = await orchestrator.getScenarioEngine().processAction(conversation.id, content);
      return {
        hostResponse: "收到行动指令，我来推进剧情。",
        scenarioNarration: narration,
      };
    }

    if (intent.type === "import_card") {
      return {
        hostResponse: "主人，请把 SillyTavern 卡通过 /api/characters/import 上传，我会自动解析并创建角色。",
      };
    }

    const hostResponse = await orchestrator.chatAsHost(content);
    return {
      hostResponse,
    };
  }

  private async loadScenarioCharacters(userId: string, primaryCharacterId: string): Promise<Character[]> {
    const characters = await prisma.character.findMany({
      where: {
        OR: [{ id: primaryCharacterId }, { userId }, { isBuiltin: true }],
      },
      take: 4,
      orderBy: { updatedAt: "desc" },
    });

    if (!characters.length) {
      throw new Error("No available characters for scenario");
    }

    return characters;
  }

  private async findCharacterForUser(userId: string, rawName?: string): Promise<Character> {
    if (rawName) {
      const byName = await prisma.character.findFirst({
        where: {
          OR: [{ userId }, { isBuiltin: true }],
          name: {
            contains: rawName,
          },
        },
        orderBy: { updatedAt: "desc" },
      });

      if (byName) {
        return byName;
      }
    }

    const fallback = await prisma.character.findFirst({
      where: {
        OR: [{ userId }, { isBuiltin: true }],
      },
      orderBy: { updatedAt: "desc" },
    });

    if (!fallback) {
      throw new Error("No character available");
    }

    return fallback;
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
}

export const chatEngine = new ChatEngine();

