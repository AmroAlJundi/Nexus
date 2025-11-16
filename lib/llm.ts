import Anthropic from "@anthropic-ai/sdk";

export type LLMProvider = "claude" | "ollama";

export interface LLMMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface LLMConfig {
  provider: LLMProvider;
  model?: string;
  apiKey?: string;
  baseURL?: string; // For Ollama
}

export class LLMClient {
  private config: LLMConfig;
  private anthropic?: Anthropic;

  constructor(config: LLMConfig) {
    this.config = config;

    if (config.provider === "claude") {
      this.anthropic = new Anthropic({
        apiKey: config.apiKey || process.env.ANTHROPIC_API_KEY,
      });
    }
  }

  async chat(messages: LLMMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<string> {
    if (this.config.provider === "claude") {
      return this.chatClaude(messages, options);
    } else if (this.config.provider === "ollama") {
      return this.chatOllama(messages, options);
    }

    throw new Error(`Unsupported LLM provider: ${this.config.provider}`);
  }

  private async chatClaude(messages: LLMMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<string> {
    if (!this.anthropic) {
      throw new Error("Anthropic client not initialized");
    }

    // Separate system messages from user/assistant messages
    const systemMessages = messages.filter(m => m.role === "system");
    const conversationMessages = messages.filter(m => m.role !== "system");

    const systemPrompt = systemMessages.map(m => m.content).join("\n\n");

    const response = await this.anthropic.messages.create({
      model: this.config.model || "claude-3-5-sonnet-20241022",
      max_tokens: options?.maxTokens || 4096,
      temperature: options?.temperature || 0.7,
      system: systemPrompt || undefined,
      messages: conversationMessages.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
    });

    const content = response.content[0];
    if (content.type === "text") {
      return content.text;
    }

    throw new Error("Unexpected response format from Claude");
  }

  private async chatOllama(messages: LLMMessage[], options?: { temperature?: number; maxTokens?: number }): Promise<string> {
    // Ollama implementation for future
    const baseURL = this.config.baseURL || "http://localhost:11434";
    const model = this.config.model || "llama2";

    const response = await fetch(`${baseURL}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({
          role: m.role,
          content: m.content,
        })),
        stream: false,
        options: {
          temperature: options?.temperature || 0.7,
          num_predict: options?.maxTokens || 4096,
        },
      }),
    });

    const data = await response.json();
    return data.message?.content || "";
  }
}

// Singleton instance
let llmClient: LLMClient | null = null;

export function getLLMClient(): LLMClient {
  if (!llmClient) {
    llmClient = new LLMClient({
      provider: (process.env.LLM_PROVIDER as LLMProvider) || "claude",
      model: process.env.LLM_MODEL,
      apiKey: process.env.ANTHROPIC_API_KEY,
      baseURL: process.env.OLLAMA_BASE_URL,
    });
  }
  return llmClient;
}
