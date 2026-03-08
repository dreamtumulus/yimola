import type { Character } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db/prisma";
import { OpenAICompatibleClient } from "./ai-client";
import { CharacterAgent } from "./character-agent";
import { ScenarioEngine } from "./scenario-engine";

export type UserIntentType =
  | "create_character"
  | "summon_character"
  | "dismiss_character"
  | "chat_host"
  | "start_scenario"
  | "scenario_action"
  | "import_card";

export type UserIntent = {
  type: UserIntentType;
  confidence: number;
  characterName?: string;
  query?: string;
};

export type CharacterCreationResult = {
  character: Character;
  clarifyingQuestions: string[];
  sourceSummary?: string;
};

export class HostOrchestrator {
  private readonly aiClient: OpenAICompatibleClient;

  private readonly scenarioEngine: ScenarioEngine;

  private readonly characterAgents = new Map<string, CharacterAgent>();

  constructor() {
    this.aiClient = new OpenAICompatibleClient();
    this.scenarioEngine = new ScenarioEngine(this.aiClient);
  }

  getScenarioEngine(): ScenarioEngine {
    return this.scenarioEngine;
  }

  async createCharacterAgent(
    name: string,
    personality: string,
    description: string,
    backstory: string,
    options?: {
      userId?: string;
      firstMessage?: string;
      worldInfo?: unknown;
      cardData?: unknown;
    },
  ): Promise<Character> {
    const character = await prisma.character.create({
      data: {
        userId: options?.userId,
        name,
        personality,
        description,
        scenario: backstory,
        firstMessage: options?.firstMessage,
        worldInfo: options?.worldInfo as Prisma.InputJsonValue | undefined,
        cardData: options?.cardData as Prisma.InputJsonValue | undefined,
      },
    });

    const agent = CharacterAgent.fromCharacter(character);
    this.characterAgents.set(character.id, agent);
    this.scenarioEngine.registerCharacterAgent(agent);

    return character;
  }

  async invokeCharacterAgent(
    characterId: string,
    userMessage: string,
    sessionId = "default",
  ): Promise<{ name: string; response: string }> {
    const character = await prisma.character.findUnique({
      where: { id: characterId },
    });

    if (!character) {
      throw new Error("Character not found");
    }

    const agent = await this.getCharacterAgent(character);
    const response = await agent.generateReply(sessionId, userMessage);
    return {
      name: character.name,
      response,
    };
  }

  formatHostResponse(characterName: string, characterResponse: string, hostCommentary: string): string {
    return `主人，${characterName}说：'${characterResponse}' （${hostCommentary}）`;
  }

  async searchAndCreateCharacter(query: string, userId?: string): Promise<CharacterCreationResult> {
    const cleanedQuery = query.trim();
    if (!cleanedQuery) {
      throw new Error("Character query is required");
    }

    const searchResult = await this.searchCharacterInfo(cleanedQuery);
    const generated = await this.generateCharacterDraft(cleanedQuery, searchResult.summary);

    const character = await this.createCharacterAgent(
      generated.name,
      generated.personality,
      generated.description,
      generated.backstory,
      {
        userId,
        firstMessage: generated.firstMessage,
      },
    );

    return {
      character,
      sourceSummary: searchResult.summary,
      clarifyingQuestions: [
        `要把${character.name}设定成更温柔还是更强势？`,
        "要保留原作世界观，还是改成现代背景？",
        "你希望Ta和你的关系是什么（朋友/恋人/导师）？",
      ],
    };
  }

  parseUserIntent(message: string): UserIntent {
    const text = message.trim();

    const createMatch = /(创建|做一个|create|new)\s*([\u4e00-\u9fa5a-zA-Z0-9_\-·]+)/i.exec(text);
    if (createMatch) {
      return {
        type: "create_character",
        confidence: 0.9,
        characterName: createMatch[2],
        query: text,
      };
    }

    const summonMatch = /(让|召唤|叫|summon)\s*([\u4e00-\u9fa5a-zA-Z0-9_\-·]+)/i.exec(text);
    if (summonMatch) {
      return {
        type: "summon_character",
        confidence: 0.88,
        characterName: summonMatch[2],
      };
    }

    if (/(解散|退下|dismiss|回来|回到主持人)/i.test(text)) {
      return {
        type: "dismiss_character",
        confidence: 0.9,
      };
    }

    if (/(导入|import).*(卡|card)/i.test(text)) {
      return {
        type: "import_card",
        confidence: 0.9,
      };
    }

    if (/(开始|start).*(剧本|scenario|rp|roleplay)/i.test(text)) {
      return {
        type: "start_scenario",
        confidence: 0.86,
      };
    }

    if (/(行动|action|我做|我尝试|我说)/i.test(text)) {
      return {
        type: "scenario_action",
        confidence: 0.6,
      };
    }

    return {
      type: "chat_host",
      confidence: 0.55,
    };
  }

  async chatAsHost(userMessage: string, userId?: string): Promise<string> {
    const defaultPrompt =
      "你是Yimola的主持人/指挥官。你要礼貌、简洁、会调度角色，优先用中文回应并称呼用户为主人。";

    const hostSoul = userId
      ? await (prisma as any).hostSoulConfig.findUnique({
          where: { userId },
          select: { soulText: true },
        })
      : null;

    const systemPrompt = hostSoul?.soulText?.trim()
      ? `${defaultPrompt}\n\n补充人格设定（最高优先级）：\n${hostSoul.soulText.trim()}`
      : defaultPrompt;

    return this.aiClient.chat(
      [
        {
          role: "system",
          content: systemPrompt,
        },
        {
          role: "user",
          content: userMessage,
        },
      ],
      { temperature: 0.7 },
    );
  }

  async generateNarration(characterName: string, characterResponse: string, userId?: string): Promise<string> {
    return this.chatAsHost(
      `请用一句非常简短的旁白（不超过25字）点评${characterName}刚才这句话的氛围，不要复述原文：${characterResponse}`,
      userId,
    );
  }

  private async getCharacterAgent(character: Character): Promise<CharacterAgent> {
    const cached = this.characterAgents.get(character.id);
    if (cached) {
      cached.syncConfig({
        id: character.id,
        name: character.name,
        personality: character.personality,
        description: character.description,
        scenario: character.scenario,
        firstMessage: character.firstMessage,
        worldInfo: character.worldInfo,
        cardData: character.cardData,
      });
      return cached;
    }

    const agent = CharacterAgent.fromCharacter(character);
    this.characterAgents.set(character.id, agent);
    this.scenarioEngine.registerCharacterAgent(agent);
    return agent;
  }

  private async searchCharacterInfo(query: string): Promise<{ summary: string }> {
    const response = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
      { method: "GET", headers: { Accept: "application/json" } },
    );

    if (!response.ok) {
      return { summary: "No reliable web summary found." };
    }

    const payload = (await response.json()) as { extract?: string };
    return {
      summary: payload.extract?.trim() || "No reliable web summary found.",
    };
  }

  private async generateCharacterDraft(query: string, summary: string): Promise<{
    name: string;
    personality: string;
    description: string;
    backstory: string;
    firstMessage: string;
  }> {
    const raw = await this.aiClient.chat(
      [
        {
          role: "system",
          content:
            "Generate a roleplay character profile as compact JSON with fields: name, personality, description, backstory, firstMessage. Keep each field under 200 Chinese characters.",
        },
        {
          role: "user",
          content: `Character request: ${query}\nWeb summary: ${summary}`,
        },
      ],
      { temperature: 0.75 },
    );

    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const name = typeof parsed.name === "string" && parsed.name.trim().length > 0 ? parsed.name.trim() : query;

      return {
        name,
        personality: typeof parsed.personality === "string" ? parsed.personality : `${name}性格鲜明，适合角色扮演。`,
        description: typeof parsed.description === "string" ? parsed.description : `${name}是基于公开资料构建的角色。`,
        backstory: typeof parsed.backstory === "string" ? parsed.backstory : `${name}拥有完整的背景故事。`,
        firstMessage: typeof parsed.firstMessage === "string" ? parsed.firstMessage : `主人，我是${name}，很高兴见到你。`,
      };
    } catch {
      return {
        name: query,
        personality: `${query}性格鲜明，适合角色扮演。`,
        description: `${query}是基于公开资料构建的角色。`,
        backstory: `${query}拥有完整的背景故事。`,
        firstMessage: `主人，我是${query}，很高兴见到你。`,
      };
    }
  }
}

export const orchestrator = new HostOrchestrator();

