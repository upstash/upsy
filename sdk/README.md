# @upstash/upsy

Use [Upsy](https://upsy.ai) from your code: your Gmail, Google Calendar, Drive, Slack, Notion, memory, files and more, with an API key and the access you choose.

```bash
npm install @upstash/upsy
```

```ts
import { Upsy } from "@upstash/upsy";

const upsy = new Upsy({ apiKey: process.env.UPSY_API_KEY });

const tools = await upsy.listTools();
const threads = await upsy.call("search_threads", { query: "invoice newer_than:7d" });
```

## Get an API key

In Upsy, open **Assistants › Add assistant › Your code**, or **Settings › API keys**. Name the key, choose when it expires, and choose what it can use: each app is Read-only or All. The key starts with `upsy_sk_` and is shown once. Keep it on your server, for example in `UPSY_API_KEY`, never in a browser.

Each key is an assistant of its own on the **Assistants** page, with its own access, history and on/off switch. Regenerate or remove it there.

## API

### `new Upsy(options?)`

| Option | Default | |
|---|---|---|
| `apiKey` | `UPSY_API_KEY` | Your key (`upsy_sk_…`). |
| `url` | `UPSY_URL`, then `https://upsy.ai/connect` | Upsy's MCP address. |
| `timeout` | `120000` | How long one call may take, in milliseconds. |
| `fetch` | global `fetch` | A fetch to use instead. |

### `upsy.listTools()`

The tools this key may use: `{ name, title?, description, inputSchema, readOnly }[]`. `inputSchema` is the JSON Schema of the arguments.

### `upsy.call(name, args?, { signal?, timeout? })`

Runs a tool and returns what it gave back: JSON parsed, else text. Results with images or files come back as their content blocks.

### `upsy.callRaw(name, args?, { signal?, timeout? })`

Runs a tool and returns the whole MCP result (`content`, `structuredContent`, `isError`) without throwing on `isError`.

### `upsy.instructions()`

What Upsy tells every assistant about the apps and accounts this key can use. Good as a system prompt.

### `upsy.close()`

Closes the connection. A later call opens a new one.

### Errors

- `UpsyAuthError`: the key is missing, wrong, expired or revoked, or its assistant was removed.
- `UpsyToolError`: the tool ran and said it failed, for example an action the key isn't allowed. `error.tool` names it and `error.result` holds the MCP result.

Both extend `UpsyError`. When Upsy is briefly unavailable (503), calls are tried again up to three times.

## Vercel AI SDK

```ts
import { anthropic } from "@ai-sdk/anthropic";
import { generateText, isStepCount } from "ai";
import { Upsy } from "@upstash/upsy";
import { upsyTools } from "@upstash/upsy/ai";

const upsy = new Upsy();

const { text } = await generateText({
  model: anthropic("claude-sonnet-5-5"),
  system: await upsy.instructions(),
  tools: await upsyTools(upsy),
  stopWhen: isStepCount(10),
  prompt: "Summarize the invoices I got this week.",
});
```

`upsyTools(upsy, { only: ["search_threads"] })` hands the model fewer tools. `ai` 6 or later is a peer dependency of `@upstash/upsy/ai` only.

## Without the SDK

Upsy is an MCP server. Any MCP client can connect to `https://upsy.ai/connect` over Streamable HTTP with the header `Authorization: Bearer <key>`. See the [guide](https://upsy.ai/guides/upsy-api).

## Development

```bash
pnpm install
pnpm test       # builds, then runs the tests
```

Publish from this folder after `pnpm test`: `npm publish --access public`.

## License

MIT
