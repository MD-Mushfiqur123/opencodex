export interface Message {
  role: "user" | "assistant" | "system";
  content: string;
  tool_calls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface ToolDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LLMResponse {
  content: string;
  tool_calls?: { name: string; args: string }[];
}

export interface LLMProvider {
  name: string;
  complete(messages: Message[], tools: ToolDef[]): AsyncGenerator<string>;
}

export function createProvider(type: string, apiKey: string, model: string): LLMProvider {
  switch (type) {
    case "anthropic":
      return new AnthropicProvider(apiKey, model);
    case "ollama":
      return new OllamaProvider(model);
    case "openai":
    default:
      return new OpenAIProvider(apiKey, model);
  }
}

class OpenAIProvider implements LLMProvider {
  name = "openai";
  constructor(private apiKey: string, private model: string) {}

  async *complete(messages: Message[], tools: ToolDef[]) {
    const body = {
      model: this.model,
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      tools: tools.map((t) => ({
        type: "function" as const,
        function: { name: t.name, description: t.description, parameters: t.parameters },
      })),
    };

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ ...body, stream: true }),
    });

    if (!res.ok) throw new Error(`OpenAI error: ${await res.text()}`);
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const data = line.slice(6).trim();
          if (data === "[DONE]") return;
          try {
            const json = JSON.parse(data);
            const delta = json.choices?.[0]?.delta;
            if (delta?.content) yield delta.content;
          } catch {}
        }
      }
    }
  }
}

class AnthropicProvider implements LLMProvider {
  name = "anthropic";
  constructor(private apiKey: string, private model: string) {}

  async *complete(messages: Message[], tools: ToolDef[]) {
    const systemMsg = messages.find((m) => m.role === "system");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 4096,
        system: systemMsg?.content || undefined,
        messages: messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content })),
        tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters })),
      }),
    });

    if (!res.ok) throw new Error(`Anthropic error: ${await res.text()}`);
    const data = await res.json();
    for (const block of data.content || []) {
      if (block.type === "text") yield block.text;
    }
  }
}

class OllamaProvider implements LLMProvider {
  name = "ollama";
  constructor(private model: string) {}

  async *complete(messages: Message[], tools: ToolDef[]) {
    const res = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        stream: false,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        tools: tools.map((t) => ({
          type: "function",
          function: { name: t.name, description: t.description, parameters: t.parameters },
        })),
      }),
    });

    if (!res.ok) throw new Error(`Ollama error: ${await res.text()}`);
    const data = await res.json();
    yield data.message?.content || "";
  }
}
