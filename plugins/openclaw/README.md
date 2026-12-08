# Upsy for OpenClaw

Give [OpenClaw](https://openclaw.ai) your Gmail, Google Calendar, Drive, Slack, Notion and more through [Upsy](https://upsy.ai). No Google Cloud project, no OAuth keys to store: one sign-in, and you choose what OpenClaw can touch, app by app.

```bash
openclaw plugins install @upstash/openclaw-upsy
```

Then sign in. In OpenClaw's Control UI, open **Settings › Plugins › Upsy** and select **Sign in**. A tab opens: sign in to Upsy, choose what OpenClaw can use, and click **Allow**. The plugin page changes to **Connected** by itself. Then send OpenClaw a new message.

You can also sign in from a terminal on the computer where OpenClaw runs:

```bash
openclaw mcp login upsy
```

OpenClaw's Gateway keeps running while you sign in. This plugin needs OpenClaw 2026.12.1 or later.

## OpenClaw on another computer

If OpenClaw runs on a server or another computer, the sign-in's last page won't load in your browser, as it goes back to OpenClaw at `127.0.0.1`. Sign in from a terminal on that computer instead of the plugin page:

```bash
openclaw mcp login upsy
```

It prints a link and returns. Open the link in your browser, sign in to Upsy and click **Allow**. When the last page fails to load, copy its full address from the browser, and finish on the computer where OpenClaw runs, with its Gateway still running:

```bash
openclaw mcp login upsy --callback-url '<the address you copied>'
```

This works only for a sign-in started with `openclaw mcp login upsy`. The address from a sign-in started on the plugin page is refused as expired.

## What the plugin adds

- It declares Upsy as the `upsy` MCP server: `https://upsy.ai/connect` over Streamable HTTP, signed in with OAuth. OpenClaw adds the server while the plugin is enabled, and drops it when you disable or uninstall the plugin. An `upsy` server saved in OpenClaw's config replaces the plugin's and stays after the plugin is gone.
- It writes nothing to `mcp.servers` in OpenClaw's config, so Upsy doesn't appear in **Settings › MCP**, `openclaw mcp list` or `openclaw mcp status`, which show only servers saved there. To see whether OpenClaw is signed in, open the plugin's page.
- It has no commands and no settings, and its entry registers nothing. OpenClaw holds the sign-in.

Upsy's tools reach OpenClaw's agents as `upsy__` followed by the tool's name, such as `upsy__search_threads`.

## Coming from 0.1

0.1 had `openclaw upsy setup`, which saved Upsy under `mcp.servers` in OpenClaw's config. That saved server keeps working after you update, and OpenClaw uses it instead of the plugin's. The `openclaw upsy` commands are gone: to sign in again, use the plugin's page or `openclaw mcp login upsy`.

To let the plugin add the server instead, run `openclaw mcp unset upsy`. That also drops the sign-in, so sign in again after.

## Choosing what OpenClaw can do

On [upsy.ai](https://upsy.ai), open OpenClaw MCP on the **Assistants** page to set each app to Read-only or All, pick single actions, see everything OpenClaw did, or turn it off.

OpenClaw can hide tools on its side too, once Upsy is saved in its config. Saving it keeps your sign-in:

```bash
openclaw mcp set upsy '{"url":"https://upsy.ai/connect","transport":"streamable-http","auth":"oauth"}'
openclaw mcp tools upsy --exclude 'send_message,email_trash'
```

## Removing Upsy

```bash
openclaw mcp logout upsy
openclaw plugins uninstall upsy
```

If Upsy is also saved in OpenClaw's config, from 0.1's `openclaw upsy setup` or from hiding tools above, remove it too. Uninstalling the plugin leaves it in place:

```bash
openclaw mcp unset upsy
```

## Development

```bash
pnpm install
pnpm test
npm pack --pack-destination /tmp
openclaw plugins install npm-pack:/tmp/upstash-openclaw-upsy-0.2.0.tgz --force
```

To point OpenClaw at another Upsy, such as a local server, save that address in OpenClaw's config. A server saved there replaces the plugin's:

```bash
openclaw mcp set upsy '{"url":"http://localhost:3000/connect","transport":"streamable-http","auth":"oauth"}'
```

`openclaw mcp unset upsy` goes back to the plugin's.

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
