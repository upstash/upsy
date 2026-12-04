import { Client, StreamableHTTPClientTransport, type CallToolResult, type FetchLike } from "@modelcontextprotocol/client";
import { textOf, valueOf } from "./result.js";

// Upsy from your code. Upsy is an MCP server; this is a thin client for it that signs in with an API
// key (upsy_sk_…), returns plain data, and tells you clearly when the key is refused. Everything the
// key may use is a tool: listTools() names them, call() runs one.

export const VERSION = "0.1.0";

/** Upsy's MCP address. */
export const DEFAULT_URL = "https://upsy.ai/connect";

const KEY_PREFIX = "upsy_sk_";
const KEYS_PAGE = "https://upsy.ai/settings";

export type UpsyOptions = {
  /** Your API key (upsy_sk_…). Defaults to the UPSY_API_KEY environment variable. */
  apiKey?: string;
  /** Upsy's MCP address. Defaults to the UPSY_URL environment variable, then https://upsy.ai/connect. */
  url?: string;
  /** How long one call may take, in milliseconds. Defaults to 120 seconds. */
  timeout?: number;
  /** A fetch to use instead of the global one. */
  fetch?: FetchLike;
};

export type CallOptions = {
  /** Cancels the call. */
  signal?: AbortSignal;
  /** How long this call may take, in milliseconds. */
  timeout?: number;
};

/** A tool this key may use. */
export type UpsyTool = {
  name: string;
  title?: string;
  description: string;
  /** JSON Schema for the arguments. */
  inputSchema: Record<string, unknown>;
  /** Only looks things up: doesn't send, change or delete. */
  readOnly: boolean;
};

export type { CallToolResult };

export class UpsyError extends Error {
  override name = "UpsyError";
}

/** The API key is missing, wrong, expired or revoked, or its assistant was removed. */
export class UpsyAuthError extends UpsyError {
  override name = "UpsyAuthError";
}

/** The tool ran and said it failed (a refused action, a bad argument, an error from the app). */
export class UpsyToolError extends UpsyError {
  override name = "UpsyToolError";
  constructor(
    readonly tool: string,
    message: string,
    readonly result: CallToolResult,
  ) {
    super(message);
  }
}

const env = (name: string): string | undefined => (typeof process === "undefined" ? undefined : process.env?.[name]) || undefined;

const sleep = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });

/**
 * Tries again when Upsy says it's briefly unavailable (503, with Retry-After), as it does when it
 * can't check a key for a moment. Nothing ran on those, so trying again is safe.
 */
function retrying(fetchImpl: FetchLike): FetchLike {
  return async (input, init) => {
    for (let attempt = 1; ; attempt++) {
      const res = await fetchImpl(input, init);
      if (res.status !== 503 || attempt === 3) return res;
      const seconds = Number(res.headers.get("retry-after"));
      await res.body?.cancel();
      await sleep(Math.min(Number.isFinite(seconds) && seconds > 0 ? seconds : 2, 10) * 1000, init?.signal);
    }
  };
}

const refused = () =>
  new UpsyAuthError(`Upsy refused the API key: it's wrong, expired or revoked, or its assistant was removed. Check your keys at ${KEYS_PAGE}.`);

export class Upsy {
  readonly url: string;
  readonly #apiKey: string;
  readonly #timeout: number;
  readonly #fetch: FetchLike;
  #client: Promise<Client> | undefined;

  constructor(options: UpsyOptions = {}) {
    const apiKey = options.apiKey ?? env("UPSY_API_KEY");
    if (!apiKey) throw new UpsyAuthError(`No API key: pass { apiKey } or set UPSY_API_KEY. Create one at ${KEYS_PAGE}.`);
    if (!apiKey.startsWith(KEY_PREFIX)) throw new UpsyAuthError(`That isn't an Upsy API key: they start with ${KEY_PREFIX}.`);
    this.#apiKey = apiKey;
    this.url = options.url ?? env("UPSY_URL") ?? DEFAULT_URL;
    this.#timeout = options.timeout ?? 120_000;
    this.#fetch = retrying(options.fetch ?? ((input, init) => fetch(input, init)));
  }

  /** The tools this key may use, as chosen for its assistant on upsy.ai. */
  async listTools(options: CallOptions = {}): Promise<UpsyTool[]> {
    const client = await this.#connect();
    const tools: UpsyTool[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.#run(() => client.listTools(cursor ? { cursor } : undefined, this.#request(options)));
      for (const t of page.tools) {
        tools.push({
          name: t.name,
          ...(t.title && { title: t.title }),
          description: t.description ?? "",
          inputSchema: t.inputSchema as Record<string, unknown>,
          readOnly: t.annotations?.readOnlyHint === true,
        });
      }
      cursor = page.nextCursor;
    } while (cursor);
    return tools;
  }

  /**
   * Runs a tool and returns what it gave back as plain data (JSON when it's JSON, else text).
   * Throws UpsyToolError when the tool says it failed, and UpsyAuthError when the key is refused.
   */
  async call<T = unknown>(name: string, args: Record<string, unknown> = {}, options: CallOptions = {}): Promise<T> {
    const result = await this.callRaw(name, args, options);
    if (result.isError) throw new UpsyToolError(name, textOf(result) || `${name} failed.`, result);
    return valueOf(result) as T;
  }

  /**
   * Runs a tool and returns the whole MCP result: every content block, and isError instead of a throw.
   * A tool this key can't use at all still throws UpsyToolError: there's no result to return.
   */
  async callRaw(name: string, args: Record<string, unknown> = {}, options: CallOptions = {}): Promise<CallToolResult> {
    const client = await this.#connect();
    try {
      return (await this.#run(() => client.callTool({ name, arguments: args }, this.#request(options)))) as CallToolResult;
    } catch (err) {
      // Upsy lists only the tools a key may use, so an unknown one is usually an app that's off or Read-only.
      if (err instanceof Error && err.name === "ProtocolError" && /not found/i.test(err.message)) {
        const message = `${name} isn't available to this key: its app is off or Read-only for this key in Upsy, or no tool has that name. listTools() shows what it can use.`;
        throw new UpsyToolError(name, message, { content: [{ type: "text", text: message }], isError: true });
      }
      throw err;
    }
  }

  /**
   * What Upsy tells an agent about this key's access: which apps and accounts it has and how to use
   * them. Good as (part of) a system prompt.
   */
  async instructions(): Promise<string | undefined> {
    return (await this.#connect()).getInstructions();
  }

  /** Closes the connection. A later call opens a new one. */
  async close(): Promise<void> {
    const client = this.#client;
    this.#client = undefined;
    await (await client?.catch(() => undefined))?.close();
  }

  #request(options: CallOptions) {
    return { timeout: options.timeout ?? this.#timeout, ...(options.signal && { signal: options.signal }) };
  }

  /** Stateless on Upsy's side: one connection is reused for every call. */
  #connect(): Promise<Client> {
    this.#client ??= this.#run(async () => {
      const client = new Client({ name: "upsy-sdk", version: VERSION });
      const transport = new StreamableHTTPClientTransport(new URL(this.url), {
        authProvider: {
          token: async () => this.#apiKey,
          // A key isn't refreshed: being refused is final.
          onUnauthorized: async () => {
            throw refused();
          },
        },
        fetch: this.#fetch,
        requestInit: { headers: { "user-agent": `upsy-sdk/${VERSION}` } },
      });
      await client.connect(transport);
      return client;
    }).catch((err: unknown) => {
      this.#client = undefined;
      throw err;
    });
    return this.#client;
  }

  /** Refusals of the key come back as UpsyAuthError, however the transport put them. */
  async #run<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof UpsyError) throw err;
      if (isUnauthorized(err)) throw refused();
      throw err;
    }
  }
}

function isUnauthorized(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  if (err.name === "UnauthorizedError") return true;
  const status = (err as { status?: unknown; code?: unknown; data?: { status?: unknown } }).data?.status ?? (err as { status?: unknown }).status;
  return status === 401;
}
