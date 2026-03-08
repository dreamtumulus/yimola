import { inflateSync } from "node:zlib";

export type ParsedCard = {
  name: string;
  description?: string;
  personality?: string;
  scenario?: string;
  firstMessage?: string;
  avatar?: string;
  worldInfo?: unknown;
  cardData: Record<string, unknown>;
};

function parsePossibleCardPayload(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  const candidates = [trimmed];

  try {
    candidates.push(Buffer.from(trimmed, "base64").toString("utf8"));
  } catch {
    // ignored
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object") {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // ignored
    }
  }

  return null;
}

function extractTextChunkData(chunkType: string, chunkData: Buffer): string | null {
  if (chunkType === "tEXt") {
    const idx = chunkData.indexOf(0);
    if (idx === -1) {
      return chunkData.toString("utf8");
    }
    return chunkData.subarray(idx + 1).toString("utf8");
  }

  if (chunkType === "zTXt") {
    const idx = chunkData.indexOf(0);
    if (idx === -1 || idx + 2 >= chunkData.length) {
      return null;
    }
    const compressed = chunkData.subarray(idx + 2);
    return inflateSync(compressed).toString("utf8");
  }

  if (chunkType === "iTXt") {
    const keywordEnd = chunkData.indexOf(0);
    if (keywordEnd === -1) {
      return null;
    }

    const compressionFlag = chunkData[keywordEnd + 1];
    let cursor = keywordEnd + 3;

    const languageTagEnd = chunkData.indexOf(0, cursor);
    if (languageTagEnd === -1) {
      return null;
    }
    cursor = languageTagEnd + 1;

    const translatedKeywordEnd = chunkData.indexOf(0, cursor);
    if (translatedKeywordEnd === -1) {
      return null;
    }
    cursor = translatedKeywordEnd + 1;

    const textData = chunkData.subarray(cursor);
    if (compressionFlag === 1) {
      return inflateSync(textData).toString("utf8");
    }
    return textData.toString("utf8");
  }

  return null;
}

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

export function normalizeSillyTavernCard(card: Record<string, unknown>): ParsedCard {
  const data = (card.data ?? card) as Record<string, unknown>;
  const name = getString(data.name) ?? getString(card.name) ?? "Unnamed Character";

  return {
    name,
    description: getString(data.description) ?? getString(card.description),
    personality: getString(data.personality) ?? getString(card.personality),
    scenario: getString(data.scenario) ?? getString(card.scenario),
    firstMessage:
      getString(data.first_mes) ??
      getString(data.first_message) ??
      getString(card.first_mes) ??
      getString(card.first_message),
    avatar: getString(data.avatar) ?? getString(card.avatar),
    worldInfo: data.character_book ?? card.character_book ?? data.world_info ?? card.world_info,
    cardData: card,
  };
}

export function parseSillyTavernCardJson(input: unknown): ParsedCard {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Invalid card JSON payload");
  }

  return normalizeSillyTavernCard(input as Record<string, unknown>);
}

export function parseSillyTavernCardFromPng(buffer: Buffer): ParsedCard {
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(pngSignature)) {
    throw new Error("Invalid PNG file");
  }

  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const chunkLength = buffer.readUInt32BE(offset);
    const chunkType = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + chunkLength;

    if (dataEnd + 4 > buffer.length) {
      break;
    }

    if (chunkType === "tEXt" || chunkType === "zTXt" || chunkType === "iTXt") {
      const chunkData = buffer.subarray(dataStart, dataEnd);
      const payload = extractTextChunkData(chunkType, chunkData);
      if (payload) {
        const maybeCard = parsePossibleCardPayload(payload);
        if (maybeCard) {
          return normalizeSillyTavernCard(maybeCard);
        }
      }
    }

    offset = dataEnd + 4;
  }

  throw new Error("No embedded SillyTavern card metadata found in PNG");
}