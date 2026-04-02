import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import path from "path";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const PROJECT_ROOT = path.resolve(process.cwd());

// Paths the AI is allowed to read/write
const ALLOWED_DIRS = ["app", "components", "lib"];

function safePath(filePath: string): string | null {
  const resolved = path.resolve(PROJECT_ROOT, filePath);
  if (!resolved.startsWith(PROJECT_ROOT)) return null;
  const rel = path.relative(PROJECT_ROOT, resolved);
  const topLevel = rel.split(path.sep)[0];
  if (!ALLOWED_DIRS.includes(topLevel) && rel !== "app/globals.css") return null;
  return resolved;
}

function listFilesRecursive(dir: string, rel = ""): string[] {
  const results: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return results;
  }
  for (const e of entries) {
    if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "__tests__") continue;
    const relPath = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) results.push(...listFilesRecursive(path.join(dir, e.name), relPath));
    else results.push(relPath);
  }
  return results;
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: "list_files",
    description: "List all editable files in the project.",
    input_schema: { type: "object" as const, properties: {}, required: [] },
  },
  {
    name: "read_file",
    description: "Read the contents of a file.",
    input_schema: {
      type: "object" as const,
      properties: { path: { type: "string", description: "File path relative to project root, e.g. app/dashboard/page.tsx" } },
      required: ["path"],
    },
  },
  {
    name: "write_file",
    description: "Write (overwrite) a file with new content. Use this to make UI changes.",
    input_schema: {
      type: "object" as const,
      properties: {
        path: { type: "string", description: "File path relative to project root" },
        content: { type: "string", description: "Full new file content" },
      },
      required: ["path", "content"],
    },
  },
];

const SYSTEM = `You are a UI assistant for the Shift Coverage scheduling app running on localhost:3000. You can directly edit the app's source files to make live UI changes — Next.js will hot-reload them instantly.

When the user asks for a UI change (move this, make it blue, change the layout, etc.):
1. Read the relevant file first
2. Make the targeted change
3. Write the updated file
4. Briefly confirm what you changed

Project uses Next.js 16, React 19, Tailwind CSS v4. All styling is Tailwind utility classes. The editable directories are: app/ (pages & API routes), components/ (shared components), lib/ (utilities).

Key files:
- app/dashboard/page.tsx — main dashboard
- app/schedule/page.tsx — schedule import page
- components/ScheduleCalendar.tsx — monthly calendar
- components/ChatWidget.tsx — this chat widget
- app/globals.css — global styles

Be surgical — only change what the user asked for. Preserve all existing logic.`;

function runTool(name: string, input: Record<string, string>): string {
  if (name === "list_files") {
    const files: string[] = [];
    for (const dir of ALLOWED_DIRS) {
      const abs = path.join(PROJECT_ROOT, dir);
      if (fs.existsSync(abs)) files.push(...listFilesRecursive(abs, dir));
    }
    return files.join("\n");
  }
  if (name === "read_file") {
    const abs = safePath(input.path);
    if (!abs) return "Error: path not allowed";
    try { return fs.readFileSync(abs, "utf-8"); } catch { return "Error: file not found"; }
  }
  if (name === "write_file") {
    const abs = safePath(input.path);
    if (!abs) return "Error: path not allowed";
    try {
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, input.content, "utf-8");
      return "ok";
    } catch (e) {
      return `Error: ${e}`;
    }
  }
  return "Error: unknown tool";
}

export async function POST(req: NextRequest) {
  const { messages } = await req.json();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: object) =>
        controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));

      const apiMessages: Anthropic.MessageParam[] = messages.map(
        (m: { role: string; content: string }) => ({ role: m.role as "user" | "assistant", content: m.content })
      );

      // Agentic loop — keep going until no more tool calls
      while (true) {
        const response = await client.messages.create({
          model: "claude-sonnet-4-6",
          max_tokens: 4096,
          system: SYSTEM,
          tools: TOOLS,
          messages: apiMessages,
        });

        // Stream text content
        for (const block of response.content) {
          if (block.type === "text") {
            send({ t: "text", v: block.text });
          }
        }

        if (response.stop_reason !== "tool_use") break;

        // Run tool calls
        const toolResults: Anthropic.ToolResultBlockParam[] = [];
        for (const block of response.content) {
          if (block.type === "tool_use") {
            send({ t: "tool", v: block.name, file: (block.input as Record<string, string>).path ?? "" });
            const result = runTool(block.name, block.input as Record<string, string>);
            if (block.name === "write_file") send({ t: "written", file: (block.input as Record<string, string>).path });
            toolResults.push({ type: "tool_result", tool_use_id: block.id, content: result });
          }
        }

        apiMessages.push({ role: "assistant", content: response.content });
        apiMessages.push({ role: "user", content: toolResults });
      }

      controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8" },
  });
}
