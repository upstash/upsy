# Upsy for Hermes

Connect [Hermes Agent](https://hermes-agent.nousresearch.com) to your [Upsy](https://upsy.ai) memory, files, connected accounts and cloud browser. Hermes gets only the access you give it in Upsy.

Upsy's tools can write as well as read. With the access for it, Hermes can send email and messages, change calendars and files, and act in a cloud browser that is signed in to your sites. The plugin sets `trust: untrusted`, so Hermes asks before it calls an Upsy tool. Signing in saves a server of the same name, and Hermes 0.23 drops the plugin's setting for it, so the sign-in steps set it again. Start with Read-only, and turn Browser off unless you need it. See [Choosing what Hermes can do](#choosing-what-hermes-can-do).

```bash
hermes plugins install upsy --enable
hermes mcp add upsy --url https://upsy.ai/connect --auth oauth
# Only after Hermes confirms that it saved the server:
hermes config set mcp_servers.upsy.trust untrusted
```

The first command installs this package and turns it on. It works once Upsy is in the Hermes plugin catalog. Until then, [install from this repository](#install).

The second command signs in. A browser tab opens: sign in to Upsy, choose what Hermes can use, and click **Allow**. Back in the terminal, Hermes lists Upsy's tools and asks whether to enable them all. Press Enter. Run the last command only after Hermes says that it saved the server. If you cancelled, check `hermes mcp list` first. Then start a new chat.

After the browser step, Hermes can ignore your first answer (a Hermes issue). If the question is still shown, give the same answer again, and wait for Hermes to say that the server was saved or cancelled.

This package needs Hermes 0.23.2 or later.

## Install

By catalog name, Hermes installs the commit that Nous reviewed:

```bash
hermes plugins install upsy --enable
```

From this repository, before Upsy is listed or to get the newest commit:

```bash
hermes plugins install upstash/upsy/plugins/hermes --enable
```

Hermes warns that this source is not from its catalog. That is expected.

Without `--enable`, Hermes asks whether to turn the plugin on when you run it in an interactive terminal. Otherwise the plugin stays off. You can turn it on later:

```bash
hermes plugins enable upsy
```

## Sign in

The package declares the Upsy server, but the package format has no field for a sign-in. Add the same server with OAuth and set its trust. Do not start a chat or scheduled job between these steps. If setup is cancelled or fails, check `hermes mcp list`. Only set trust if `upsy` was saved with its URL:

```bash
hermes mcp add upsy --url https://upsy.ai/connect --auth oauth
# Only after Hermes confirms that it saved the server:
hermes config set mcp_servers.upsy.trust untrusted
```

Hermes saves the server as `upsy` in its `config.yaml` and keeps the sign-in in its `mcp-tokens` folder. The saved server has the same name as the package's, so Hermes uses the saved one. Its log notes that the package's server was skipped.

When Hermes asks whether to enable all tools, press Enter. If you select a subset there, Hermes saves the names of the tools you selected, and tools with new names stay hidden until you run `hermes mcp configure upsy`. The list does not limit apps: Upsy runs the tools of every connected app through shared tools such as `app_call`, so if you selected `app_call`, an app you connect to Upsy later is reachable through it as soon as Upsy allows it. To limit Hermes, use [Upsy's access settings](#choosing-what-hermes-can-do) instead.

After the browser step, Hermes can ignore your first answer to that question (a Hermes issue). If the question is still shown, give the same answer again, and wait for Hermes to say that the server was saved or cancelled.

Hermes signs in before it asks that question. If you answer `n` or cancel there, Hermes saves no server but keeps the sign-in. With Hermes 1.0.0 or later, the package's own server then uses that sign-in, so Hermes stays connected to Upsy. Repeat both sign-in steps and press Enter when prompted, or [remove the sign-in](#removing-upsy).

To sign in again later, run `hermes mcp login upsy`.

If you already saved Upsy, keep your sign-in and follow the [saved server instructions](#saved-servers) before use.

### Hermes Desktop

With Hermes 1.0.0 or later you can sign in from the app instead. On the **Connections** page, open **Upsy**, open **More options**, and select **Reconnect**. Finish in the browser tab. Desktop signs in the package's own server and saves nothing to `config.yaml`. If Desktop is connected to a Hermes on another computer, it brings the sign-in back to that Hermes by itself.

Before the first sign-in, Upsy shows a server error and no **Authenticate** button. Hermes offers that button only for a server it already knows to use OAuth, and the package cannot say so. Use **Reconnect**.

The classic layout (**Capabilities › Connectors**) has no **Reconnect**, and versions before 1.0.0 refuse to sign in a server that comes from a plugin. In both cases, use the terminal steps above.

### Hermes on another computer

If Hermes runs on a server or another computer, the sign-in's last page won't load in your browser, as it goes back to Hermes at `127.0.0.1`. Run both sign-in commands above in a terminal on that computer. Hermes prints the sign-in link and waits. When it detects an SSH session, it also prints the callback port. If you don't see a port, use the first option. Then do one of these:

- Open the link, sign in to Upsy and click **Allow**. When the last page fails to load, copy its full address from the browser and paste it into the terminal where Hermes waits.
- Forward the port from your own computer first, then open the link and let the last page load:

  ```bash
  ssh -N -L <port>:127.0.0.1:<port> <user>@<host>
  ```

## What the plugin adds

- The `upsy` MCP server: `https://upsy.ai/connect` over Streamable HTTP. Hermes connects to it while the plugin is enabled. Until you sign in, Upsy answers 401 and Hermes has no Upsy tools.
- The `upsy:use-upsy` skill. It tells Hermes how to find Upsy's tools, use the right account, stay inside the access you gave, and check a result before it repeats an action.
- Nothing else. The package has no local code, install scripts, settings or background processes, holds no credentials, and sends no telemetry of its own.

## Choosing what Hermes can do

Upsy's [tool list](https://upsy.ai/docs) marks each tool as Read, Write or Sensitive write. A write usually changes only your own data in a way you can undo, such as saving a draft or a file. Some writes reach other people: `channel_send` posts in an Upsy Meet channel, where everyone in it reads the message. A sensitive write reaches other people, deletes, or acts on a website. With the access for it, Hermes can:

- send email, and Slack, Telegram and other messages
- trash email and delete drafts
- create, change and delete calendar events, and answer invitations
- share Drive files, and edit Google Docs and Sheets
- post and comment on LinkedIn
- run any tool of an app you connected, such as Notion or Linear
- click and type in a cloud browser that is signed in to your sites

Start with **Read-only**. Upsy's sign-in page turns everything on for a new assistant, with each app at All. Set each app to Read-only, or untick it. Each app then gives Hermes only its read tools. Memory, Files, Browser and, if you already have playbooks, Playbooks are separate switches, not apps, so Read-only does not cover them. Untick Browser unless you want Hermes to control the sites you are signed in to. Files lets Hermes save its own files, and Memory and Playbooks let it suggest changes that you approve. Upsy Meet channel tools stay available to every enabled assistant, even with Files off: Hermes can create and join channels (in your workspaces or from an invite link), post messages and files, read the files in channels it joins and your workspace's shared files, and create or change workspace channel templates. When a task needs a write, give that app All, or pick the single actions, on the **Assistants** page of [upsy.ai](https://upsy.ai). The same page can turn Hermes off. Upsy applies these settings on its server, so they hold whatever Hermes's config says. Review Hermes's Upsy tool activity in Upsy's History.

The plugin sets `trust: untrusted`, so Hermes asks before it calls an Upsy tool. What Hermes may do at all is still set in Upsy, so keep that narrow too. The skill tells Hermes that a request to draft or summarize does not allow it to send or change anything, but Hermes does not enforce that.

- Hermes 1.0.0 and later ask before every Upsy call, reads included. Hermes 0.23 asks only before tools that Upsy does not mark as Read.
- You approve once for this call, for the chat, or always. Chat and always approvals cover the same tool with any arguments. Always allowing `app_call` covers every action of every connected app that Upsy permits through it.
- Where nobody can answer, such as a cron job or `hermes chat -q`, Hermes refuses each call it would ask about. A tool you answered "always" for still runs.
- `/yolo`, `--yolo` and `approvals.mode: off` skip the question.

### Saved servers

Signing in saves an `upsy` server in `config.yaml`. Current Hermes keeps the plugin's `untrusted` for it unless the saved server sets `trust` itself. Hermes 0.23 uses only the saved server's settings, so the server is at `trust: full`. Set it on the saved server for both:

```bash
hermes config set mcp_servers.upsy.trust untrusted
```

Then start a new chat, and check that `config.yaml` shows `trust: untrusted` under `mcp_servers.upsy`. Run the command only after `hermes mcp add` has saved `upsy` in `config.yaml`. Without the saved server, this creates an entry with no address, and Upsy stops connecting.

## Checking it works

```bash
hermes plugins list
```

This shows `upsy` as enabled. Then ask Hermes in a new chat: "Read my Upsy memory and list my files." You can also ask for a read from any app you allowed. In a chat that was already open, run `/reload mcp` first. On Hermes 0.23.5 and earlier, the command is `/reload-mcp`.

If you signed in with `hermes mcp add`, you can also test the connection from the terminal:

```bash
hermes mcp test upsy
```

It connects to Upsy and lists the tools it finds. Some may be listed although Upsy refuses to run them. It reads only saved servers. After a Desktop sign-in there is none, and it reports that `upsy` is not in the config. Check in a chat instead.

## Removing Upsy

First see whether Hermes has a saved server:

```bash
hermes mcp list
```

If `upsy` is listed, remove the saved server and its sign-in:

```bash
hermes mcp remove upsy
```

If it is not listed, there is no saved server. A sign-in from Hermes Desktop, or from a `hermes mcp add` that you cancelled after the browser step, is still stored. Remove it with Hermes 1.0.0 or later:

```bash
hermes mcp logout upsy
```

Hermes 0.23 has no `logout`. Run the `hermes mcp add` command again, press Enter to save the server, then run `hermes mcp remove upsy`.

Then remove the plugin:

```bash
hermes plugins remove upsy
```

Removing or disabling the plugin alone is not enough. A saved server keeps Hermes connected to Upsy, and the sign-in stays in the `mcp-tokens` folder.

If you answered "always" to a `trust: untrusted` question, also delete the `mcp:upsy/...` entries from `command_allowlist` with `hermes config edit`.

To end Hermes's access on Upsy's side as well, turn it off on the **Assistants** page.

## What leaves your computer

- Hermes connects to `https://upsy.ai/connect`. Each tool call sends the tool's arguments to Upsy. Upsy calls the apps you connected and returns their data, such as mail, events, files and messages, to Hermes and to the model provider you set up in Hermes.
- Gmail, Google Calendar and Google Drive go through Composio, a service provider of Upsy. Composio keeps the access to those accounts and makes the requests to Google. Upsy's [Subprocessors](https://upsy.ai/subprocessors) page lists the other providers.
- The cloud browser runs at Upsy and keeps the sessions of the sites you signed in to there. With Browser access, Hermes can read those sites and act on them as you.
- Hermes stores Upsy's OAuth tokens in the `mcp-tokens` folder of its home directory. Upsy keeps the access to your connected apps in the storage you chose in Upsy, and Composio keeps it for the three Google apps. This package stores neither.
- Upsy's server decides which tools Hermes sees. The list follows your Upsy settings and can change when Upsy changes. It is not part of this package or of the commit the Hermes catalog pins.
- Upsy's History records assistant activity: the action, the time, and short details such as an email's subject. Clicks and typing through Upsy's browser tools are recorded. The text passed to `browser_type` is left out, but each key sent with `browser_press_key` is recorded. Successful page reads, screenshots and scrolling are not. With a direct browser connection through `browser_open`, History shows the connection, tab changes and navigation, but not single clicks or keystrokes. Channel messages are not recorded there either: see them in Upsy Meet. Upsy keeps this history while your account exists. Memory suggestions need your approval in Upsy.

See Upsy's [Privacy Policy](https://upsy.ai/privacy) and [Terms of Service](https://upsy.ai/terms). For help, contact [Upstash support](https://upstash.com/contact).

## Development

Run the check the Hermes catalog runs, from the repository root:

```bash
hermes plugins validate plugins/hermes --install-deps
```

`skills/use-upsy/SKILL.md` started as a copy of the skill in `plugins/cursor` and `plugins/chatgpt`, but is narrower: the Hermes catalog requires that it loads only when the user names Upsy or uses an account already connected through it, and that it suggests connecting accounts only when the user asks about Upsy. Hermes loads only files inside the package, and a catalog install checks out only this folder, so a link to another folder would not load. Carry other changes across the three copies, but keep these limits here.

## Publishing

For maintainers. A plugin enters the Hermes plugin catalog through a pull request to [NousResearch/hermes-agent](https://github.com/NousResearch/hermes-agent) that adds `plugin-catalog/upsy.yaml`. For a direct submission, an owner or a major contributor of this repository opens the pull request. The entry sets `subdir: plugins/hermes` and `requires_hermes: ">=0.23.2"`, which is the package's only minimum version, as `plugin.json` has no field for it. It pins one full commit SHA of this repository, in `sha`, `docs_url` and the `image` URL of `assets/banner.svg`, the 2:1 image for the catalog card. Put the disclosure in the pull request description: the write actions and `trust: untrusted` from [Choosing what Hermes can do](#choosing-what-hermes-can-do), and [What leaves your computer](#what-leaves-your-computer).

To release a change, bump `version` in `plugin.json`, merge, then open a new pull request there that moves the version and all three SHA references. See [Submitting to the Plugin Catalog](https://hermes-agent.nousresearch.com/docs/developer-guide/plugins/catalog-submission).

## License

The files in this package are licensed under [MIT](LICENSE). Upsy's hosted service is governed by its Terms of Service.
