export type LorebookEntry = {
  keys: string[];
  content: string;
  insertionOrder: number;
  enabled: boolean;
  position: string;
};

export type SillyTavernV2Card = {
  name: string;
  description?: string;
  personality?: string;
  scenario?: string;
  firstMes?: string;
  mesExample?: string;
  systemPrompt?: string;
  postHistoryInstructions?: string;
  worldInfo: LorebookEntry[];
  raw: Record<string, unknown>;
};

function getRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
    .filter((entry) => entry.length > 0);
}

function toNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    if (value === "true") {
      return true;
    }
    if (value === "false") {
      return false;
    }
  }
  return fallback;
}

export function extractLorebookEntries(input: unknown): LorebookEntry[] {
  const record = getRecord(input);
  if (!record) {
    return [];
  }

  const rawEntries = Array.isArray(record.entries)
    ? record.entries
    : Array.isArray(record.world_info)
      ? record.world_info
      : [];

  return rawEntries
    .map((entry, index) => {
      const raw = getRecord(entry);
      if (!raw) {
        return null;
      }

      const keys = asStringList(raw.keys).concat(asStringList(raw.key));
      const content = asString(raw.content) ?? asString(raw.comment);
      if (!content) {
        return null;
      }

      return {
        keys,
        content,
        insertionOrder: toNumber(raw.insertion_order, index),
        enabled: toBoolean(raw.enabled, true),
        position: asString(raw.position) ?? "before_char",
      } satisfies LorebookEntry;
    })
    .filter((entry): entry is LorebookEntry => entry !== null)
    .sort((a, b) => a.insertionOrder - b.insertionOrder);
}

export function parseSillyTavernCardV2(input: unknown): SillyTavernV2Card {
  const root = getRecord(input);
  if (!root) {
    throw new Error("Invalid SillyTavern card payload");
  }

  const data = getRecord(root.data) ?? root;

  const name = asString(data.name) ?? asString(root.name) ?? "Unnamed Character";
  const characterBook = getRecord(data.character_book) ?? getRecord(root.character_book);
  const worldInfo = extractLorebookEntries(characterBook ?? data.world_info ?? root.world_info);

  return {
    name,
    description: asString(data.description) ?? asString(root.description),
    personality: asString(data.personality) ?? asString(root.personality),
    scenario: asString(data.scenario) ?? asString(root.scenario),
    firstMes:
      asString(data.first_mes) ??
      asString(data.first_message) ??
      asString(root.first_mes) ??
      asString(root.first_message),
    mesExample: asString(data.mes_example) ?? asString(root.mes_example),
    systemPrompt: asString(data.system_prompt) ?? asString(root.system_prompt),
    postHistoryInstructions:
      asString(data.post_history_instructions) ?? asString(root.post_history_instructions),
    worldInfo,
    raw: root,
  };
}

export function buildSillyTavernSystemPrompt(card: Pick<
  SillyTavernV2Card,
  "name" | "description" | "personality" | "scenario" | "systemPrompt" | "postHistoryInstructions" | "mesExample"
>): string {
  const sections = [
    card.systemPrompt ? `System Prompt:\n${card.systemPrompt}` : "",
    `Character Name:\n${card.name}`,
    card.description ? `Description:\n${card.description}` : "",
    card.personality ? `Personality:\n${card.personality}` : "",
    card.scenario ? `Scenario:\n${card.scenario}` : "",
    card.mesExample ? `Dialogue Examples:\n${card.mesExample}` : "",
    card.postHistoryInstructions ? `Post History Instructions:\n${card.postHistoryInstructions}` : "",
    "Stay in-character and avoid breaking roleplay.",
  ].filter((value) => value.length > 0);

  return sections.join("\n\n");
}

