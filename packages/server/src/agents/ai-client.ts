export type AiChatRole = "system" | "user" | "assistant";

export type AiChatMessage = {
  role: AiChatRole;
  content: string;
};

export type AiClientOptions = {
  temperature?: number;
  maxTokens?: number;
};

// Anthropic Messages API response types
type AnthropicContentBlock = {
  type: string;
  text?: string;
};

type AnthropicResponse = {
  content?: AnthropicContentBlock[];
  error?: {
    type?: string;
    message?: string;
  };
  type?: string;
};

export class OpenAICompatibleClient {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor() {
    this.apiUrl = (process.env.AI_API_URL ?? "https://node-hk.sssaicode.com/api/v1").replace(/\/$/, "");
    this.apiKey = process.env.AI_API_KEY ?? "";
    this.model = process.env.AI_MODEL ?? "claude-opus-4-6";
  }

  async chat(messages: AiChatMessage[], options?: AiClientOptions): Promise<string> {
    if (!this.apiKey) {
      return "AI 未配置，请设置 AI_API_KEY 环境变量。";
    }

    // Separate system message from conversation messages
    const systemMessage = messages.find(m => m.role === "system");
    const conversationMessages = messages.filter(m => m.role !== "system");

    const body: Record<string, unknown> = {
      model: this.model,
      max_tokens: options?.maxTokens ?? 1024,
      messages: conversationMessages.map(m => ({
        role: m.role,
        content: m.content,
      })),
    };

    if (systemMessage) {
      body.system = systemMessage.content;
    }

    if (options?.temperature !== undefined) {
      body.temperature = options.temperature;
    }

    try {
      const response = await fetch(`${this.apiUrl}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify(body),
      });

      const data = (await response.json()) as AnthropicResponse;

      if (!response.ok) {
        const errMsg = data.error?.message ?? response.statusText;
        console.error(`AI request failed: ${response.status} ${errMsg}`);
        return `AI 请求失败: ${errMsg}`;
      }

      const text = data.content
        ?.filter(block => block.type === "text")
        .map(block => block.text)
        .join("")
        .trim();

      return text || "AI 返回了空内容。";
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("AI client error:", msg);
      return `AI 连接失败: ${msg}`;
    }
  }
}
