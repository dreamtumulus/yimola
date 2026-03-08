import { MessageRole, type Character, type Conversation, type Message } from "@prisma/client";
import { prisma } from "../db/prisma";
import { orchestrator, type UserIntent } from "../agents/orchestrator";

type ConversationWithActiveCharacter = Conversation & {
  activeCharacterId: string | null;
};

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
  narratorComment?: Message;
  scenarioNarration?: Message;
};

export type SummonCharacterResult = {
  conversation: ConversationWithActiveCharacter;
  characterResponse?: Message;
  narratorComment?: Message;
};

export type DismissCharacterResult = {
  conversation: ConversationWithActiveCharacter;
  narratorComment?: Message;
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
        activeCharacterId: characterId ?? null,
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

      const narratorComment = outcome.narratorComment
        ? await tx.message.create({
            data: {
              conversationId,
              role: MessageRole.NARRATOR,
              content: outcome.narratorComment,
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
        narratorComment,
        scenarioNarration,
      };
    });

    return {
      userMessage,
      assistantMessage: createdMessages.assistantMessage,
      characterResponse: createdMessages.characterResponse,
      narratorComment: createdMessages.narratorComment,
      scenarioNarration: createdMessages.scenarioNarration,
      intent,
    };
  }

  async summonCharacter(
    userId: string,
    conversationId: string,
    characterLookup: { characterId?: string; characterName?: string },
  ): Promise<SummonCharacterResult> {
    const conversation = await this.ensureConversationOwnership(userId, conversationId);
    const character = characterLookup.characterId
      ? await this.findCharacterForUserById(userId, characterLookup.characterId)
      : await this.findCharacterForUser(userId, characterLookup.characterName);

    const hasCharacterMessage = await prisma.message.findFirst({
      where: {
        conversationId: conversation.id,
        role: MessageRole.ASSISTANT,
        characterName: character.name,
      },
      select: { id: true },
    });

    const summonedText = hasCharacterMessage
      ? (
          await orchestrator.invokeCharacterAgent(
            character.id,
            "请以角色身份继续当前对话，并对主人做一句简短回应。",
            conversation.id,
          )
        ).response
      : (character.firstMessage?.trim() ?? "");

    const fallbackText =
      summonedText.length > 0
        ? summonedText
        : (
            await orchestrator.invokeCharacterAgent(
              character.id,
              "请以角色身份做一段首次出场自我介绍，语气自然。",
              conversation.id,
            )
          ).response;

    const narratorText = await orchestrator.generateNarration(character.name, fallbackText, userId);

    const result = await prisma.$transaction(async (tx) => {
      const updatedConversation = (await (tx.conversation as any).update({
        where: { id: conversation.id },
        data: {
          activeCharacterId: character.id,
          updatedAt: new Date(),
        },
      })) as ConversationWithActiveCharacter;

      const characterResponse = await tx.message.create({
        data: {
          conversationId: conversation.id,
          role: MessageRole.ASSISTANT,
          content: fallbackText,
          characterName: character.name,
        },
      });

      const narratorComment = narratorText
        ? await tx.message.create({
            data: {
              conversationId: conversation.id,
              role: MessageRole.NARRATOR,
              content: narratorText,
              characterName: "Narrator",
            },
          })
        : undefined;

      return {
        conversation: updatedConversation,
        characterResponse,
        narratorComment,
      };
    });

    return result;
  }

  async dismissCharacter(userId: string, conversationId: string): Promise<DismissCharacterResult> {
    const conversation = await this.ensureConversationOwnership(userId, conversationId);
    const narratorText = "旁白：角色已退场，对话切回主持人。";

    const result = await prisma.$transaction(async (tx) => {
      const updatedConversation = (await (tx.conversation as any).update({
        where: { id: conversation.id },
        data: { activeCharacterId: null, updatedAt: new Date() },
      })) as ConversationWithActiveCharacter;

      const narratorComment = await tx.message.create({
        data: {
          conversationId: conversation.id,
          role: MessageRole.NARRATOR,
          content: narratorText,
          characterName: "Narrator",
        },
      });

      return {
        conversation: updatedConversation,
        narratorComment,
      };
    });

    return result;
  }

  private async resolveIntent(
    userId: string,
    conversation: ConversationWithActiveCharacter,
    content: string,
    intent: UserIntent,
  ): Promise<{
    hostResponse: string;
    characterResponse?: { content: string; characterName: string };
    narratorComment?: string;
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
      await (prisma.conversation as any).update({
        where: { id: conversation.id },
        data: { activeCharacterId: character.id },
      });

      const hasCharacterMessage = await prisma.message.findFirst({
        where: {
          conversationId: conversation.id,
          role: MessageRole.ASSISTANT,
          characterName: character.name,
        },
        select: { id: true },
      });

      const characterText = hasCharacterMessage
        ? (
            await orchestrator.invokeCharacterAgent(
              character.id,
              "请以角色身份继续当前对话，并对主人做一句简短回应。",
              conversation.id,
            )
          ).response
        : (character.firstMessage?.trim() ?? "");

      const responseText =
        characterText.length > 0
          ? characterText
          : (
              await orchestrator.invokeCharacterAgent(
                character.id,
                "请以角色身份做一段首次出场自我介绍，语气自然。",
                conversation.id,
              )
            ).response;

      const narratorComment = await orchestrator.generateNarration(character.name, responseText, userId);

      return {
        hostResponse: `主人，已召唤 ${character.name}。`,
        characterResponse: {
          content: responseText,
          characterName: character.name,
        },
        narratorComment,
      };
    }

    if (intent.type === "dismiss_character") {
      await (prisma.conversation as any).update({
        where: { id: conversation.id },
        data: { activeCharacterId: null },
      });

      return {
        hostResponse: "主人，已切回主持人模式。",
      };
    }

    if (intent.type === "start_scenario") {
      const scenarioCharacters = await this.loadScenarioCharacters(userId, conversation.characterId ?? undefined);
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

    if (conversation.activeCharacterId) {
      const characterReply = await orchestrator.invokeCharacterAgent(
        conversation.activeCharacterId,
        content,
        conversation.id,
      );
      const narratorComment = await orchestrator.generateNarration(characterReply.name, characterReply.response, userId);
      return {
        hostResponse: `主人，已转达给 ${characterReply.name}。`,
        characterResponse: {
          content: characterReply.response,
          characterName: characterReply.name,
        },
        narratorComment,
      };
    }

    const hostResponse = await orchestrator.chatAsHost(content);
    return {
      hostResponse,
    };
  }

  private async loadScenarioCharacters(userId: string, primaryCharacterId?: string): Promise<Character[]> {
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

  private async findCharacterForUserById(userId: string, characterId: string): Promise<Character> {
    const character = await prisma.character.findFirst({
      where: {
        id: characterId,
        OR: [{ userId }, { isBuiltin: true }],
      },
    });

    if (!character) {
      throw new Error("Character not found");
    }

    return character;
  }

  private async ensureConversationOwnership(
    userId: string,
    conversationId: string,
  ): Promise<ConversationWithActiveCharacter> {
    const conversation = (await prisma.conversation.findFirst({
      where: { id: conversationId, userId },
    })) as ConversationWithActiveCharacter | null;

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    return conversation;
  }
}

export const chatEngine = new ChatEngine();
