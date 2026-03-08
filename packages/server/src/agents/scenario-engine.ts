import type { Character } from "@prisma/client";
import { OpenAICompatibleClient } from "./ai-client";
import { CharacterAgent } from "./character-agent";
import { extractLorebookEntries } from "./silly-tavern-compat";

export type ScenarioSessionState = {
  id: string;
  title: string;
  description?: string;
  scene: string;
  currentCharacterId: string;
  plotProgress: number;
  characterStates: Record<string, string>;
  worldInfo: string[];
  participants: Array<{
    id: string;
    name: string;
  }>;
};

type StartScenarioInput = {
  sessionId: string;
  title: string;
  description?: string;
  characters: Character[];
  initialScene?: string;
  worldInfo?: unknown;
};

export class ScenarioEngine {
  private readonly aiClient: OpenAICompatibleClient;

  private readonly sessions = new Map<string, ScenarioSessionState>();

  private readonly characterAgents = new Map<string, CharacterAgent>();

  constructor(aiClient?: OpenAICompatibleClient) {
    this.aiClient = aiClient ?? new OpenAICompatibleClient();
  }

  registerCharacterAgent(agent: CharacterAgent): void {
    this.characterAgents.set(agent.id, agent);
  }

  getSession(sessionId: string): ScenarioSessionState | undefined {
    return this.sessions.get(sessionId);
  }

  startScenario(input: StartScenarioInput): ScenarioSessionState {
    if (!input.characters.length) {
      throw new Error("Scenario requires at least one character");
    }

    const worldInfoEntries = [
      ...extractLorebookEntries(input.worldInfo),
      ...input.characters.flatMap((character) => extractLorebookEntries(character.worldInfo)),
    ];

    const participants = input.characters.map((character) => ({
      id: character.id,
      name: character.name,
    }));

    const characterStates = participants.reduce<Record<string, string>>((acc, participant) => {
      acc[participant.id] = "ready";
      return acc;
    }, {});

    const session: ScenarioSessionState = {
      id: input.sessionId,
      title: input.title,
      description: input.description,
      scene: input.initialScene ?? "故事开始，所有角色登场。",
      currentCharacterId: participants[0].id,
      plotProgress: 0,
      characterStates,
      worldInfo: worldInfoEntries.map((entry) => entry.content),
      participants,
    };

    this.sessions.set(input.sessionId, session);
    return session;
  }

  async processAction(sessionId: string, userAction: string): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Scenario session not found");
    }

    session.plotProgress = Math.min(100, session.plotProgress + 10);
    session.characterStates[session.currentCharacterId] = `reacting to: ${userAction.slice(0, 80)}`;

    return this.narrateScene(sessionId, userAction);
  }

  async narrateScene(sessionId: string, latestAction?: string): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Scenario session not found");
    }

    const currentParticipant = session.participants.find((item) => item.id === session.currentCharacterId);
    const worldInfoText = session.worldInfo.length ? `世界设定:\n${session.worldInfo.slice(0, 8).join("\n")}` : "";

    const narration = await this.aiClient.chat(
      [
        {
          role: "system",
          content:
            "你是剧本主持人/DM。职责是描述场景、控制节奏、给角色留出行动空间。输出要有画面感，长度2-4句，中文。",
        },
        {
          role: "user",
          content: [
            `标题: ${session.title}`,
            session.description ? `简介: ${session.description}` : "",
            `当前场景: ${session.scene}`,
            `当前回合角色: ${currentParticipant?.name ?? "未知"}`,
            `剧情进度: ${session.plotProgress}%`,
            latestAction ? `玩家行动: ${latestAction}` : "",
            worldInfoText,
          ]
            .filter((line) => line.length > 0)
            .join("\n"),
        },
      ],
      { temperature: 0.8 },
    );

    session.scene = narration;
    return narration;
  }

  switchCharacter(sessionId: string, characterId: string): ScenarioSessionState {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error("Scenario session not found");
    }

    if (!session.participants.some((participant) => participant.id === characterId)) {
      throw new Error("Character is not part of this scenario");
    }

    session.currentCharacterId = characterId;
    return session;
  }
}

