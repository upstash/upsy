import type { CallToolResult } from "@modelcontextprotocol/client";

/** The text of a result's text blocks, one per line. */
export function textOf(result: CallToolResult): string {
  return result.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");
}

/**
 * What a tool returned, as plain data: its structured content when it has some, else its text parsed
 * as JSON, else the text itself. A result with images or files comes back as its content blocks
 * (callRaw gives the whole result).
 */
export function valueOf(result: CallToolResult): unknown {
  if (result.structuredContent !== undefined) return result.structuredContent;
  if (result.content.some((block) => block.type !== "text")) return result.content;
  const text = textOf(result);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
