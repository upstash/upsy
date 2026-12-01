/** Upsy's MCP server, as OpenClaw saves it under mcp.servers. Without the transport OpenClaw uses SSE, which Upsy doesn't serve. */
export const SERVER_NAME = "upsy";
export const DEFAULT_URL = "https://upsy.ai/connect";

export type ServerDefinition = { url: string; transport: "streamable-http"; auth: "oauth" };

export function upsyServer(url: string): ServerDefinition {
  return { url, transport: "streamable-http", auth: "oauth" };
}

/** Whether OpenClaw's saved server differs from Upsy's. Saving again over a matching one would drop its sign-in. */
export function needsSave(saved: unknown, url: string): boolean {
  if (!saved || typeof saved !== "object") return true;
  const s = saved as Record<string, unknown>;
  return s.url !== url || s.transport !== "streamable-http" || s.auth !== "oauth" || s.enabled === false;
}

/**
 * The code (and issuer) from the address of the sign-in's last page, which loads only on the computer
 * OpenClaw runs on. Pasted from the browser on another computer, it finishes the sign-in by hand.
 */
export function callbackParams(text: string): { code: string; iss?: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  const code = url.searchParams.get("code");
  if (!code) return null;
  const iss = url.searchParams.getAll("iss");
  if (iss.length > 1) return null;
  return iss.length === 1 ? { code, iss: iss[0] } : { code };
}

/** Whether `openclaw gateway status --json` shows a Gateway running. */
export function gatewayRunning(status: unknown): boolean {
  if (!status || typeof status !== "object") return false;
  const s = status as { rpc?: { ok?: unknown }; port?: { status?: unknown; listeners?: unknown } };
  if (s.rpc?.ok === true) return true;
  if (s.port?.status === "busy") return true;
  return Array.isArray(s.port?.listeners) && s.port.listeners.length > 0;
}

/** OpenClaw's own hints for finishing by hand: this plugin asks for the pasted address instead. */
export function isManualLoginHint(line: string): boolean {
  return /cannot reach this terminal|--issuer <iss>|After approval, run/.test(line);
}

/**
 * Upsy's sign-in state from `openclaw mcp status --json`: authorized, requires-authorization,
 * pending-authorization or unauthenticated. Undefined when Upsy isn't listed.
 */
export function signInState(status: unknown): string | undefined {
  const servers = (status as { servers?: unknown } | null)?.servers;
  if (!Array.isArray(servers)) return undefined;
  const upsy = servers.find((s) => (s as { name?: unknown } | null)?.name === SERVER_NAME) as
    | { authStatus?: { state?: unknown } }
    | undefined;
  const state = upsy?.authStatus?.state;
  return typeof state === "string" ? state : undefined;
}

/** What `openclaw upsy status` says, from the saved server and its sign-in state. */
export function statusMessage(saved: unknown, state: string | undefined): string {
  if (!saved || typeof saved !== "object") return "Upsy isn't set up. Run openclaw upsy setup.";
  const s = saved as { url?: unknown; enabled?: unknown };
  if (s.enabled === false) return "Upsy is turned off in OpenClaw. Run openclaw upsy setup to turn it on.";
  const at = typeof s.url === "string" && s.url !== DEFAULT_URL ? ` at ${s.url}` : "";
  if (state === "authorized") return `OpenClaw is signed in to Upsy${at}.`;
  if (state === "requires-authorization") return `OpenClaw needs to sign in to Upsy${at} again. Run openclaw upsy setup.`;
  return `OpenClaw isn't signed in to Upsy${at}. Run openclaw upsy setup.`;
}
