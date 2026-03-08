import type { Character } from "@prisma/client";
import { OpenAICompatibleClient } from "./ai-client";
import {
  extractLorebookEntries,
  parseSillyTavernCardV2,
  type LorebookEntry,
} from "./silly-tavern-compat";

type SessionMessage = {
  role: "user" | "assistant";
  content: string;
};

export type CharacterAgentConfig = {
  id: string;
  name: string;
  personality?: string | null;
  description?: string | null;
  scenario?: string | null;
  firstMessage?: string | null;
  worldInfo?: unknown;
  cardData?: unknown;
};

export class CharacterAgent {
  private readonly aiClient: OpenAICompatibleClient;

  private config: CharacterAgentConfig;

  private readonly sessionHistory = new Map<string, SessionMessage[]>();

  private lorebookEntries: LorebookEntry[] = [];

  private systemPrompt = "";

  constructor(config: CharacterAgentConfig, aiClient?: OpenAICompatibleClient) {
    this.config = config;
    this.aiClient = aiClient ?? new OpenAICompatibleClient();
    this.applyConfig(config);
  }

  static fromCharacter(character: Character): CharacterAgent {
    return new CharacterAgent({
      id: character.id,
      name: character.name,
      personality: character.personality,
      description: character.description,
      scenario: character.scenario,
      firstMessage: character.firstMessage,
      worldInfo: character.worldInfo,
      cardData: character.cardData,
    });
  }

  get id(): string {
    return this.config.id;
  }

  get name(): string {
    return this.config.name;
  }

  syncConfig(config: CharacterAgentConfig): void {
    this.applyConfig(config);
  }

  async generateReply(sessionId: string, userMessage: string): Promise<string> {
    const history = this.sessionHistory.get(sessionId) ?? [];
    const lorebookContext = this.buildLorebookContext(userMessage, history);

    const response = await this.aiClient.chat([
      { role: "system", content: this.systemPrompt },
      ...(lorebookContext ? [{ role: "system" as const, content: lorebookContext }] : []),
      ...history.slice(-12).map((item) => ({ role: item.role, content: item.content })),
      { role: "user", content: userMessage },
    ]);

    const nextHistory = history.concat(
      { role: "user", content: userMessage },
      { role: "assistant", content: response },
    );

    this.sessionHistory.set(sessionId, nextHistory.slice(-24));
    return response;
  }

  private applyConfig(config: CharacterAgentConfig): void {
    this.config = config;

    const parsedCard = config.cardData ? parseSillyTavernCardV2(config.cardData) : undefined;
    this.lorebookEntries = parsedCard?.worldInfo.length
      ? parsedCard.worldInfo
      : extractLorebookEntries(config.worldInfo);

    const description = (parsedCard?.description ?? config.description ?? "").trim();
    const personality = (parsedCard?.personality ?? config.personality ?? "").trim();
    const scenario = (parsedCard?.scenario ?? config.scenario ?? "").trim();
    const extraSystemPrompt = (parsedCard?.systemPrompt ?? "").trim();
    const extraBehavior = (parsedCard?.postHistoryInstructions ?? "").trim();

    this.systemPrompt = [
      `你正在扮演角色：${config.name}。`,
      "你必须始终使用该角色的人设、语气和立场回复，避免出戏。",
      `角色描述：${description || "未提供"}`,
      `角色性格：${personality || "未提供"}`,
      `角色场景：${scenario || "未提供"}`,
      extraSystemPrompt ? `补充系统设定：${extraSystemPrompt}` : "",
      extraBehavior ? `补充行为约束：${extraBehavior}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  private buildLorebookContext(userMessage: string, history: SessionMessage[]): string {
    if (!this.lorebookEntries.length) {
      return "";
    }

    const corpus = `${history.map((entry) => entry.content).join("\n")}\n${userMessage}`.toLowerCase();
    const matched = this.lorebookEntries.filter((entry) => {
      if (!entry.enabled) {
        return false;
      }
      if (!entry.keys.length) {
        return true;
      }
      return entry.keys.some((key) => corpus.includes(key.toLowerCase()));
    });

    if (!matched.length) {
      return "";
    }

    const lines = matched.slice(0, 6).map((entry) => `- ${entry.content}`);
    return `World Info / Lorebook:\n${lines.join("\n")}`;
  }
}
