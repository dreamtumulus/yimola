export type AiChatRole = "system" | "user" | "assistant";

export type AiChatMessage = {
  role: AiChatRole;
  content: string;
};

export type AiClientOptions = {
  apiUrl?: string;
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

type AiChoice = {
  message?: {
    content?: string;
  };
};

type AiChatCompletionResponse = {
  choices?: AiChoice[];
  error?: {
    message?: string;
  };
};

export class OpenAICompatibleClient {
  private readonly apiUrl: string;

  private readonly apiKey: string;

  private readonly model: string;

  constructor(options?: AiClientOptions) {
    this.apiUrl = (options?.apiUrl ?? process.env.AI_API_URL ?? "https://api.openai.com/v1").replace(/\/$/, "");
    this.apiKey = options?.apiKey ?? process.env.AI_API_KEY ?? "";
    this.model = options?.model ?? process.env.AI_MODEL ?? "gpt-4o-mini";
  }

  async chat(messages: AiChatMessage[], options?: Pick<AiClientOptions, "temperature" | "maxTokens">): Promise<string> {
    if (!this.apiKey) {
      throw new Error("Missing AI_API_KEY");
    }

    const response = await fetch(`${this.apiUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      }),
    });

    const body = (await response.json()) as AiChatCompletionResponse;

    if (!response.ok) {
      const details = body.error?.message ?? response.statusText;
      throw new Error(`AI request failed: ${response.status} ${details}`);
    }

    const content = body.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error("AI response did not contain content");
    }

    return content;
  }
}

