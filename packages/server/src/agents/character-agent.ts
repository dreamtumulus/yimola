import type { Character } from "@prisma/client";
import { OpenAICompatibleClient } from "./ai-client";
import {
  buildSillyTavernSystemPrompt,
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

  private readonly config: CharacterAgentConfig;

  private readonly sessionHistory = new Map<string, SessionMessage[]>();

  private readonly lorebookEntries: LorebookEntry[];

  private readonly systemPrompt: string;

  constructor(config: CharacterAgentConfig, aiClient?: OpenAICompatibleClient) {
    this.config = config;
    this.aiClient = aiClient ?? new OpenAICompatibleClient();

    const parsedCard = config.cardData ? parseSillyTavernCardV2(config.cardData) : undefined;
    this.lorebookEntries = parsedCard?.worldInfo.length
      ? parsedCard.worldInfo
      : extractLorebookEntries(config.worldInfo);

    this.systemPrompt = buildSillyTavernSystemPrompt({
      name: config.name,
      description: parsedCard?.description ?? config.description ?? undefined,
      personality: parsedCard?.personality ?? config.personality ?? undefined,
      scenario: parsedCard?.scenario ?? config.scenario ?? undefined,
      systemPrompt: parsedCard?.systemPrompt,
      postHistoryInstructions: parsedCard?.postHistoryInstructions,
      mesExample: parsedCard?.mesExample,
    });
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

