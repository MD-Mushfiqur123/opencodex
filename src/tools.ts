import { execSync } from "child_process";
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { dirname } from "path";
import { globbySync } from "globby";

export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  execute(args: Record<string, unknown>): string;
}

export const tools: Tool[] = [
  {
    name: "read",
    description: "Read a file from the local filesystem",
    parameters: {
      type: "object",
      properties: { path: { type: "string", description: "Path to the file" } },
      required: ["path"],
    },
    execute(args) {
      try {
        return readFileSync(args.path as string, "utf-8").slice(0, 5000);
      } catch (e: any) {
        return `Error: ${e.message}`;
      }
    },
  },
  {
    name: "write",
    description: "Create a new file or overwrite an existing file",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file" },
        content: { type: "string", description: "Content to write" },
      },
      required: ["path", "content"],
    },
    execute(args) {
      try {
        mkdirSync(dirname(args.path as string), { recursive: true });
        writeFileSync(args.path as string, args.content as string, "utf-8");
        return `Written ${(args.content as string).length} bytes to ${args.path}`;
      } catch (e: any) {
        return `Error: ${e.message}`;
      }
    },
  },
  {
    name: "edit",
    description: "Edit a file by replacing exact text",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to the file" },
        old: { type: "string", description: "Text to replace" },
        new: { type: "string", description: "Replacement text" },
      },
      required: ["path", "old", "new"],
    },
    execute(args) {
      try {
        const content = readFileSync(args.path as string, "utf-8");
        if (!content.includes(args.old as string)) return `Error: Text not found in ${args.path}`;
        writeFileSync(args.path as string, content.replace(args.old as string, args.new as string), "utf-8");
        return `Edited ${args.path}`;
      } catch (e: any) {
        return `Error: ${e.message}`;
      }
    },
  },
  {
    name: "bash",
    description: "Execute a shell command and get the output",
    parameters: {
      type: "object",
      properties: { command: { type: "string", description: "Command to execute" } },
      required: ["command"],
    },
    execute(args) {
      try {
        return execSync(args.command as string, {
          encoding: "utf-8",
          timeout: 30000,
          maxBuffer: 1024 * 1024,
        }).slice(0, 2000);
      } catch (e: any) {
        return `Error: ${e.message}\n${e.stdout || ""}\n${e.stderr || ""}`;
      }
    },
  },
  {
    name: "search",
    description: "Search for text patterns in project files using regex",
    parameters: {
      type: "object",
      properties: {
        pattern: { type: "string", description: "Regex pattern to search" },
        include: { type: "string", description: "File glob pattern (e.g. *.ts)" },
      },
      required: ["pattern"],
    },
    execute(args) {
      try {
        const include = args.include ? `--include "${args.include}"` : "";
        return execSync(`rg --no-heading --line-number ${include} "${args.pattern}" .`, {
          encoding: "utf-8",
          timeout: 10000,
          cwd: process.cwd(),
        }).slice(0, 2000);
      } catch {
        return "No matches found.";
      }
    },
  },
  {
    name: "glob",
    description: "Find files matching a glob pattern",
    parameters: {
      type: "object",
      properties: { pattern: { type: "string", description: "Glob pattern (e.g. **/*.ts)" } },
      required: ["pattern"],
    },
    execute(args) {
      const files = globbySync(args.pattern as string, { dot: true });
      return files.length > 0 ? files.join("\n") : "No files found.";
    },
  },
];
