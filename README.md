# opencodex

**Open-source AI coding agent for your terminal. Works with OpenAI, Anthropic, and local Ollama models.**

```
npx opencodex "add error handling to the API routes"
```

## Features

- **6 tools**: read, write, edit, bash, search, glob
- **Multi-provider**: OpenAI, Anthropic Claude, local Ollama
- **Per-step approval**: review each action before it runs
- **Streaming responses**: see the AI think in real-time
- **No vendor lock-in**: swap providers with a flag

## Quick Start

```bash
# Run interactively
npx opencodex

# With a prompt
npx opencodex "refactor the database layer"

# Auto-approve
npx opencodex -y "add tests for the user module"
```

## Providers

```bash
# OpenAI (default)
export OPENAI_API_KEY=sk-...
npx opencodex

# Anthropic
export ANTHROPIC_API_KEY=sk-ant-...
npx opencodex --provider anthropic --model claude-sonnet-4-20250514

# Local Ollama (no API key needed)
npx opencodex --provider ollama --model codellama
```

## How It Works

1. You describe what you want
2. OpenCodex thinks and responds with text or tool calls
3. You approve each action
4. Results feed back to the AI for the next step

## Supported Languages

Works with any programming language. OpenCodex reads, writes, and executes code in your project directory.

## Comparison

| Feature | OpenCodex | Claude Code | Cursor |
|---------|-----------|-------------|--------|
| Open source | ✅ | ❌ | ❌ |
| Any LLM provider | ✅ | ❌ | ❌ |
| Local models | ✅ | ❌ | ❌ |
| File editing | ✅ | ✅ | ✅ |
| Bash execution | ✅ | ✅ | ✅ |
| Per-step approval | ✅ | ✅ | ✅ |
| Free | ✅ | ❌ | ❌ |

## License

MIT
