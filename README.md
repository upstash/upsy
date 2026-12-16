# Upsy

Upsy connects AI assistants to your memory, files, connected accounts, and cloud
browser with the access you choose.

- [Upsy](https://upsy.ai/home)
- [Core application source](https://github.com/upstash/upsy-core)
- [TypeScript SDK](sdk/)
- [ChatGPT plugin](plugins/chatgpt/)
- [Cursor and Grok Bot plugin](plugins/cursor/)
- [OpenClaw plugin](plugins/openclaw/)
- [Hermes plugin](plugins/hermes/)

## TypeScript SDK

`@upstash/upsy` lives in `sdk/`. It calls Upsy from your own code with an API
key: `upsy.listTools()`, `upsy.call(name, args)`, and `upsyTools()` for the
Vercel AI SDK. See the [package README](sdk/README.md). The SDK is MIT-licensed.

## ChatGPT plugin

The plugin package lives in `plugins/chatgpt/`. It includes the manifest, MCP
configuration, icons, and the **Use Upsy** skill. It connects to
`https://upsy.ai/connect` through OAuth; account credentials and client secrets
are not part of the package.

Build and validate the upload ZIP with Python 3:

```sh
python3 plugins/build-chatgpt.py
```

The output is `dist/upsy-0.1.0.zip`. The builder includes only the six plugin
files listed in the script and runs local metadata, asset, and credential checks.
Directory submission and publishing are managed separately in the OpenAI portal.
Keep reviewer credentials and private submission details outside this repository.

## Cursor and Grok Bot

The OAuth MCP plugin and Use Upsy skill live in `plugins/cursor/`. The root
`.cursor-plugin/marketplace.json` indexes this package for Cursor. See the
[package README](plugins/cursor/README.md) for local installation, authentication,
test cases, team distribution, and marketplace submission. The Cursor package
is MIT-licensed.

## OpenClaw plugin

The `@upstash/openclaw-upsy` code plugin for ClawHub lives in
`plugins/openclaw/`. It declares Upsy as OpenClaw's `upsy` MCP server, so
OpenClaw adds the server while the plugin is enabled and signs in through
OAuth from the plugin's page. It has no runtime dependencies and holds no
credentials. See the [package README](plugins/openclaw/README.md) for
installation, development, and publishing. The OpenClaw package is MIT-licensed.

## Hermes plugin

The package for the Hermes plugin catalog lives in `plugins/hermes/`. It is a
portable Agent Plugins package: it declares Upsy as Hermes's `upsy` MCP server
and includes the **Use Upsy** skill. It has no code and holds no credentials;
Hermes signs in through OAuth with `hermes mcp add`. See the
[package README](plugins/hermes/README.md) for installation, sign-in, and
catalog submission. The Hermes package is MIT-licensed.
