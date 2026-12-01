# Upsy for OpenClaw

Give [OpenClaw](https://openclaw.ai) your Gmail, Google Calendar, Drive, Slack, Notion and more through [Upsy](https://upsy.ai). No Google Cloud project, no OAuth keys to store: one sign-in, and you choose what OpenClaw can touch, app by app.

```bash
openclaw plugins install @upstash/openclaw-upsy
openclaw upsy setup
```

Run them on the computer where OpenClaw runs. `setup` adds Upsy to OpenClaw and prints a link: open it, sign in to Upsy, choose what OpenClaw can use, and click **Allow**. Then send OpenClaw a new message.

## Commands

```bash
openclaw upsy setup    # add Upsy and sign in (again: safe to rerun)
openclaw upsy status   # whether OpenClaw is signed in to Upsy
```

## OpenClaw on another computer

If OpenClaw runs on a server or another computer, the sign-in's last page won't load in your browser, as it goes back to OpenClaw at `127.0.0.1`. Copy that page's address, paste it where `openclaw upsy setup` is waiting, and press Enter.

## What setup changes

- It saves Upsy as the `upsy` MCP server in OpenClaw's config: `https://upsy.ai/connect` over Streamable HTTP, signed in with OAuth. Running setup again keeps the sign-in if that's already saved.
- OpenClaw 2026.11 signs in only while its Gateway is stopped, so setup stops the Gateway, signs in and starts it again. Because of that, run setup in a terminal, not by asking OpenClaw in a chat.

## Choosing what OpenClaw can do

On [upsy.ai](https://upsy.ai), open OpenClaw MCP on the **Assistants** page to set each app to Read-only or All, pick single actions, see everything OpenClaw did, or turn it off. OpenClaw can hide tools on its side too: `openclaw mcp tools upsy --exclude 'send_message,email_trash'`.

## Removing Upsy

```bash
openclaw mcp logout upsy
openclaw mcp unset upsy
openclaw plugins uninstall upsy
```

## Development

```bash
pnpm install
pnpm test
npm pack --pack-destination /tmp
openclaw plugins install npm-pack:/tmp/upstash-openclaw-upsy-0.1.0.tgz --force
openclaw upsy setup --url http://localhost:3000/connect
```

`--url` points OpenClaw at another Upsy, such as a local server.

## Publishing

```bash
npm i -g clawhub
clawhub login
pnpm build
clawhub package validate .
clawhub package publish . --family code-plugin --dry-run
clawhub package publish . --family code-plugin
```

The `@upstash` scope must match the ClawHub publisher.
