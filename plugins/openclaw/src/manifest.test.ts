import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import plugin from "./index.js";

// Tests run from dist, one folder below the package root.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8"));
const manifest = read("openclaw.plugin.json");
const pkg = read("package.json");

test("declares Upsy over Streamable HTTP with OAuth, as without a transport OpenClaw uses SSE", () => {
  const { description, ...server } = manifest.mcpServers.upsy;
  assert.deepEqual(server, {
    transport: "streamable-http",
    url: "https://upsy.ai/connect",
    auth: "oauth",
  });
  assert.equal(typeof description, "string");
});

test("declares only the upsy server, and no commands", () => {
  assert.deepEqual(Object.keys(manifest.mcpServers), ["upsy"]);
  assert.equal(manifest.cliCommands, undefined);
  assert.equal(manifest.activation.onCommands, undefined);
});

test("the entry matches the manifest and registers nothing", () => {
  assert.equal(plugin.id, manifest.id);
  assert.equal(plugin.name, manifest.name);
  assert.equal(plugin.description, manifest.description);
  assert.equal(plugin.register(), undefined);
});

test("needs an OpenClaw that signs in while its Gateway runs", () => {
  assert.equal(pkg.openclaw.compat.minGatewayVersion, "2026.12.1");
  assert.equal(pkg.openclaw.install.minHostVersion, ">=2026.12.1");
});

test("has no settings", () => {
  assert.equal(plugin.configSchema.safeParse(undefined).success, true);
  assert.equal(plugin.configSchema.safeParse({}).success, true);
  assert.equal(plugin.configSchema.safeParse({ url: "https://example.com" }).success, false);
});
