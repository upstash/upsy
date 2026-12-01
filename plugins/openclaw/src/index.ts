import { spawn, spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import {
  DEFAULT_URL,
  SERVER_NAME,
  callbackParams,
  gatewayRunning,
  isManualLoginHint,
  needsSave,
  signInState,
  statusMessage,
  upsyServer,
} from "./upsy.js";

// The parts of OpenClaw's plugin API (openclaw/plugin-sdk) this plugin uses, kept here so it installs with no dependencies.
type Command = {
  command(name: string): Command;
  description(text: string): Command;
  option(flags: string, description: string, defaultValue?: string): Command;
  action(fn: (...args: any[]) => unknown): Command;
};
type CliContext = { program: Command; config: { mcp?: { servers?: Record<string, unknown> } } };
type PluginApi = {
  registerCli(
    registrar: (ctx: CliContext) => void,
    opts?: { descriptors?: { name: string; description: string; hasSubcommands: boolean }[] },
  ): void;
};

const DESCRIPTION = "Connect OpenClaw to your Upsy";

/** The OpenClaw CLI that is running this plugin, so setup changes this OpenClaw (its profile and state), not another on the PATH. */
function openclaw(): { command: string; prefix: string[] } {
  const entry = process.argv[1];
  if (entry) {
    try {
      let dir = dirname(realpathSync(entry));
      for (let i = 0; i < 6; i++) {
        const launcher = join(dir, "openclaw.mjs");
        if (existsSync(launcher)) return { command: process.execPath, prefix: [launcher] };
        const parent = dirname(dir);
        if (parent === dir) break;
        dir = parent;
      }
    } catch {}
  }
  return { command: "openclaw", prefix: [] };
}

function run(args: string[], capture = false): { ok: boolean; stdout: string; stderr: string } {
  const { command, prefix } = openclaw();
  const r = spawnSync(command, [...prefix, ...args], {
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit",
    encoding: "utf8",
  });
  return { ok: r.status === 0, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

function isGatewayRunning(): boolean {
  const r = run(["gateway", "status", "--json"], true);
  try {
    return gatewayRunning(JSON.parse(r.stdout));
  } catch {
    return false;
  }
}

function readSignInState(): string | undefined {
  const r = run(["mcp", "status", "--json"], true);
  try {
    return signInState(JSON.parse(r.stdout));
  } catch {
    return undefined;
  }
}

/** OpenClaw 2026.12 signs in with the Gateway running (finishing by hand with --callback-url); 2026.11 only with it stopped. */
function signsInWhileRunning(): boolean {
  return run(["mcp", "login", "--help"], true).stdout.includes("--callback-url");
}

/** Finishes a sign-in whose last page didn't load, from that page's address. */
function finishByHand(address: string, online: boolean): boolean {
  if (online) return run(["mcp", "login", SERVER_NAME, "--callback-url", address]).ok;
  const params = callbackParams(address);
  if (!params) return false;
  const issuer = params.iss === undefined ? [] : ["--issuer", params.iss];
  return run(["mcp", "login", SERVER_NAME, "--code", params.code, ...issuer]).ok;
}

/**
 * Runs `openclaw mcp login upsy`. While it waits for the browser, an address pasted here finishes it instead:
 * the last page loads only on the computer OpenClaw runs on.
 */
function signIn(online: boolean): Promise<boolean> {
  const { command, prefix } = openclaw();
  const child = spawn(command, [...prefix, "mcp", "login", SERVER_NAME], { stdio: ["ignore", "pipe", "pipe"] });
  const input = createInterface({ input: process.stdin });
  let running = true;
  let inputOpen = true;
  let linkShown = false;
  let pasted = false;

  // Once an address is pasted, the waiting sign-in is cancelled: its messages about that are noise.
  createInterface({ input: child.stderr! }).on("line", (line) => {
    if (!pasted) console.error(line);
  });
  createInterface({ input: child.stdout! }).on("line", (line) => {
    if (pasted || isManualLoginHint(line)) return;
    console.log(line);
    if (!linkShown && /^https?:\/\//.test(line.trim())) {
      linkShown = true;
      console.log(
        "\nSign in and choose what OpenClaw can use. If OpenClaw runs on another computer, the last page won't load: copy its address from the browser, paste it here and press Enter.",
      );
    }
  });

  return new Promise((resolve) => {
    let finished = false;
    const done = (ok: boolean) => {
      if (finished) return;
      finished = true;
      process.off("SIGINT", onInterrupt);
      input.close();
      // A paused stdin that's a pipe still keeps Node running; setup is done reading it.
      (process.stdin as { unref?: () => void }).unref?.();
      resolve(ok);
    };
    // Ctrl+C stops the sign-in, not setup, so the Gateway still starts again after.
    const onInterrupt = () => (running ? child.kill("SIGINT") : done(false));
    process.on("SIGINT", onInterrupt);

    input.on("line", (line) => {
      if (pasted || !line.trim()) return;
      if (!callbackParams(line)) {
        console.log("That isn't the last page's address. It starts with http://127.0.0.1 and has code= in it.");
        return;
      }
      pasted = true;
      const finish = () => done(finishByHand(line.trim(), online));
      if (!running) return finish();
      child.kill("SIGTERM");
      child.once("exit", finish);
    });
    input.on("close", () => {
      inputOpen = false;
      if (!running && !pasted) done(false);
    });
    child.once("exit", (code) => {
      running = false;
      if (pasted) return;
      // Exiting 0 isn't enough: when its port for the browser is taken, OpenClaw prints the link and exits without signing in.
      if (code === 0 && readSignInState() === "authorized") return done(true);
      if (code === 0 && linkShown && inputOpen) {
        console.log("When you've signed in, paste the last page's address here and press Enter.");
        return;
      }
      done(false);
    });
  });
}

async function setup(ctx: CliContext, opts: { url: string; code?: string; issuer?: string }): Promise<void> {
  if (needsSave(ctx.config.mcp?.servers?.[SERVER_NAME], opts.url)) {
    const saved = run(["mcp", "set", SERVER_NAME, JSON.stringify(upsyServer(opts.url))], true);
    if (!saved.ok) {
      process.stderr.write(saved.stderr || saved.stdout);
      console.error("Couldn't save Upsy in OpenClaw.");
      process.exitCode = 1;
      return;
    }
    console.log("Saved Upsy in OpenClaw.");
  }

  const online = signsInWhileRunning();
  let stopped = false;
  if (!online && isGatewayRunning()) {
    if (process.env.OPENCLAW_SHELL === "exec") {
      console.error(
        "Run openclaw upsy setup in a terminal on the computer where OpenClaw runs, not from a chat: this OpenClaw signs in only while its Gateway is stopped, and stopping it would end this chat.",
      );
      process.exitCode = 1;
      return;
    }
    console.log("Stopping OpenClaw's Gateway to sign in. It starts again after.");
    run(["gateway", "stop"]);
    if (isGatewayRunning()) {
      console.error(
        "OpenClaw's Gateway is still running, and this OpenClaw signs in only while it's stopped. Stop it (openclaw gateway stop, or Ctrl+C where it runs), run openclaw upsy setup, then start it again.",
      );
      process.exitCode = 1;
      return;
    }
    stopped = true;
  }

  let ok = false;
  try {
    if (opts.code) {
      const issuer = opts.issuer === undefined ? [] : ["--issuer", opts.issuer];
      ok = run(["mcp", "login", SERVER_NAME, "--code", opts.code, ...issuer]).ok;
    } else {
      ok = await signIn(online);
    }
  } finally {
    if (stopped) {
      console.log("Starting OpenClaw's Gateway again.");
      run(["gateway", "start"]);
    }
  }

  if (ok) {
    console.log("\nUpsy is connected. Send OpenClaw a new message to use it.");
    console.log("Change what it can use, or see what it did, at https://upsy.ai.");
  } else {
    console.error("\nOpenClaw didn't sign in to Upsy. Run openclaw upsy setup to try again.");
    process.exitCode = 1;
  }
}

function status(ctx: CliContext): void {
  const saved = ctx.config.mcp?.servers?.[SERVER_NAME];
  console.log(statusMessage(saved, saved ? readSignInState() : undefined));
}

export default {
  id: "upsy",
  name: "Upsy",
  description:
    "Your Gmail, Calendar, Drive, Slack, Notion and more through Upsy: one sign-in, and you choose what OpenClaw can touch.",
  configSchema: {
    safeParse(value: unknown) {
      if (value === undefined) return { success: true, data: undefined };
      if (value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 0)
        return { success: true, data: value };
      return { success: false, error: { issues: [{ path: [], message: "Upsy has no settings" }] } };
    },
    jsonSchema: { type: "object", additionalProperties: false, properties: {} },
  },
  register(api: PluginApi) {
    api.registerCli(
      (ctx) => {
        const upsy = ctx.program.command("upsy").description(DESCRIPTION);
        upsy
          .command("setup")
          .description("Add Upsy to OpenClaw and sign in")
          .option("--code <code>", "Finish a sign-in by hand with the code from its last page")
          .option("--issuer <iss>", "The iss value from that page, with --code")
          .option("--url <url>", "Upsy's MCP address", DEFAULT_URL)
          .action((opts: { url: string; code?: string; issuer?: string }) => setup(ctx, opts));
        upsy
          .command("status")
          .description("Show whether OpenClaw is signed in to Upsy")
          .action(() => status(ctx));
      },
      { descriptors: [{ name: "upsy", description: DESCRIPTION, hasSubcommands: true }] },
    );
  },
};
