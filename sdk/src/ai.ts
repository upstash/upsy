import { dynamicTool, jsonSchema, type ToolSet } from "ai";
import type { Upsy } from "./index.js";

// Upsy's tools for the Vercel AI SDK: pass them to generateText, streamText or an Agent. Each runs
// through the same key, with the same limits, as upsy.call().

export type UpsyToolsOptions = {
  /** Only these tools (by name). Defaults to every tool the key may use. */
  only?: string[];
};

/** The tools this key may use, ready for the AI SDK. */
export async function upsyTools(upsy: Upsy, options: UpsyToolsOptions = {}): Promise<ToolSet> {
  const tools = await upsy.listTools();
  const wanted = options.only && new Set(options.only);
  return Object.fromEntries(
    tools
      .filter((t) => !wanted || wanted.has(t.name))
      .map((t) => [
        t.name,
        dynamicTool({
          description: t.description,
          inputSchema: jsonSchema(t.inputSchema as Parameters<typeof jsonSchema>[0]),
          execute: (input, { abortSignal }) => upsy.call(t.name, (input ?? {}) as Record<string, unknown>, { signal: abortSignal }),
        }),
      ]),
  );
}
