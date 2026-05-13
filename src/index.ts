#!/usr/bin/env node
import { createInterface } from "readline";
import { Command } from "commander";
import chalk from "chalk";
import { createProvider, type Message, type ToolCall } from "./providers.js";
import { tools } from "./tools.js";

const program = new Command();

program
  .name("opencodex")
  .description("Open-source AI coding agent. Read, write, edit, and execute code in your terminal.")
  .version("1.0.0")
  .argument("[prompt]", "Optional prompt to run directly")
  .option("-p, --provider <name>", "LLM provider: openai, anthropic, ollama", "openai")
  .option("-m, --model <name>", "Model name", "gpt-4o")
  .option("-k, --key <key>", "API key (or set OPENAI_API_KEY / ANTHROPIC_API_KEY env)")
  .option("-y, --yes", "Auto-approve all actions")
  .action(async (prompt, opts) => {
    const apiKey = opts.key || process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY || "";
    if (!apiKey && opts.provider !== "ollama") {
      console.log(chalk.red("  Error: No API key found. Set OPENAI_API_KEY or ANTHROPIC_API_KEY"));
      process.exit(1);
    }

    const provider = createProvider(opts.provider, apiKey, opts.model);
    const toolDefs = tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters }));

    console.log(chalk.cyan(`\n  opencodex — using ${provider.name}/${opts.model}\n`));

    const messages: Message[] = [
      {
        role: "system",
        content: `You are OpenCodex, an AI coding agent that helps with software development.

Available tools:
- read(path): Read a file
- write(path, content): Create/overwrite a file
- edit(path, old, new): Replace text in a file
- bash(command): Run a shell command
- search(pattern, include?): Search code with regex
- glob(pattern): Find files by pattern

Rules:
- Read files before editing them
- Verify your work after changes
- Be concise
- Use bash to run commands when needed

Respond with tool calls in JSON format:
{"tool":"name","args":{...}}
One tool call per response.`,
      },
    ];

    if (prompt) messages.push({ role: "user", content: prompt });

    while (true) {
      if (!prompt && messages.length === 1) {
        const input = await ask(chalk.green("  You > "));
        if (input.toLowerCase() === "exit" || input.toLowerCase() === "quit") break;
        if (!input.trim()) continue;
        messages.push({ role: "user", content: input });
      }
      prompt = "";

      process.stdout.write(chalk.yellow(`\n  ${provider.name} thinking...\n`));

      let full = "";
      const stream = provider.complete(messages, toolDefs);
      for await (const chunk of stream) {
        full += chunk;
        process.stdout.write(chunk);
      }
      console.log();

      const toolMatch = full.match(/\{"tool":"(\w+)","args":(\{.*?\})\}/s);
      if (toolMatch) {
        const tName = toolMatch[1];
        const tArgs = JSON.parse(toolMatch[2]);
        const tool = tools.find((t) => t.name === tName);

        if (tool) {
          if (!opts.yes) {
            const ans = await ask(chalk.yellow(`\n  Use ${tName}? (y/n/a): `));
            if (ans.toLowerCase() === "a") opts.yes = true;
            else if (ans.toLowerCase() !== "y") {
              messages.push({ role: "user", content: `Tool ${tName} call rejected by user` });
              continue;
            }
          }

          const result = tool.execute(tArgs);
          const snippet = result.slice(0, 500);
          console.log(chalk.dim(`  Result: ${snippet}\n`));
          messages.push({ role: "user", content: `Tool ${tName} result:\n${result}` });
          continue;
        }
      }

      messages.push({ role: "assistant", content: full });
    }
  });

program.parse();

function ask(q: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((r) => rl.question(q, (a) => { rl.close(); r(a); }));
}
