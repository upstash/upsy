import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_URL,
  callbackParams,
  gatewayRunning,
  isManualLoginHint,
  needsSave,
  signInState,
  statusMessage,
  upsyServer,
} from "./upsy.js";

test("saves Upsy over Streamable HTTP with OAuth, as without a transport OpenClaw uses SSE", () => {
  assert.deepEqual(upsyServer(DEFAULT_URL), {
    url: "https://upsy.ai/connect",
    transport: "streamable-http",
    auth: "oauth",
  });
});

test("keeps a matching saved server, so setup again doesn't drop its sign-in", () => {
  assert.equal(needsSave(upsyServer(DEFAULT_URL), DEFAULT_URL), false);
  assert.equal(needsSave({ ...upsyServer(DEFAULT_URL), toolFilter: { exclude: ["send_message"] } }, DEFAULT_URL), false);
});

test("saves when missing, different, SSE or disabled", () => {
  assert.equal(needsSave(undefined, DEFAULT_URL), true);
  assert.equal(needsSave(upsyServer("http://localhost:3000/connect"), DEFAULT_URL), true);
  assert.equal(needsSave({ url: DEFAULT_URL, auth: "oauth" }, DEFAULT_URL), true);
  assert.equal(needsSave({ ...upsyServer(DEFAULT_URL), enabled: false }, DEFAULT_URL), true);
});

test("reads the code and issuer from the last page's address", () => {
  assert.deepEqual(callbackParams("  http://127.0.0.1:53682/oauth/callback?code=abc&state=xyz&iss=https%3A%2F%2Fupsy.ai \n"), {
    code: "abc",
    iss: "https://upsy.ai",
  });
  assert.deepEqual(callbackParams("http://127.0.0.1:53682/oauth/callback?code=abc&state=xyz"), { code: "abc" });
});

test("refuses text that isn't the last page's address", () => {
  assert.equal(callbackParams(""), null);
  assert.equal(callbackParams("abc"), null);
  assert.equal(callbackParams("http://127.0.0.1:53682/oauth/callback?error=access_denied"), null);
  assert.equal(callbackParams("http://127.0.0.1/cb?code=a&iss=x&iss=y"), null);
});

test("sees a running Gateway from gateway status --json", () => {
  assert.equal(gatewayRunning({ rpc: { ok: true }, port: { status: "busy", listeners: [{ pid: 1 }] } }), true);
  assert.equal(gatewayRunning({ rpc: { ok: false }, port: { status: "busy", listeners: [] } }), true);
  assert.equal(gatewayRunning({ rpc: { ok: false }, port: { status: "free", listeners: [] } }), false);
  assert.equal(gatewayRunning(null), false);
});

test("drops OpenClaw's finish-by-hand hints, which setup replaces with pasting the address", () => {
  assert.equal(
    isManualLoginHint("If the callback cannot reach this terminal, cancel this attempt, then run openclaw mcp login upsy --code <code>."),
    true,
  );
  assert.equal(
    isManualLoginHint("If the callback URL includes iss, pass its exact value with --issuer <iss> when completing login manually."),
    true,
  );
  assert.equal(isManualLoginHint("Open this URL to authorize \"upsy\":"), false);
});

test("reads Upsy's sign-in state from mcp status --json", () => {
  const status = (state: string) => ({
    servers: [
      { name: "other", authStatus: { state: "authorized" } },
      { name: "upsy", authStatus: { hasTokens: state === "authorized", state } },
    ],
  });
  assert.equal(signInState(status("authorized")), "authorized");
  assert.equal(signInState(status("pending-authorization")), "pending-authorization");
  assert.equal(signInState({ servers: [{ name: "other", authStatus: { state: "authorized" } }] }), undefined);
  assert.equal(signInState({ servers: [{ name: "upsy", auth: "none" }] }), undefined);
  assert.equal(signInState(null), undefined);
});

test("says whether OpenClaw is signed in to Upsy", () => {
  const saved = upsyServer(DEFAULT_URL);
  assert.equal(statusMessage(undefined, undefined), "Upsy isn't set up. Run openclaw upsy setup.");
  assert.equal(statusMessage(saved, "authorized"), "OpenClaw is signed in to Upsy.");
  assert.equal(
    statusMessage(upsyServer("http://localhost:3000/connect"), "authorized"),
    "OpenClaw is signed in to Upsy at http://localhost:3000/connect.",
  );
  assert.equal(statusMessage(saved, "pending-authorization"), "OpenClaw isn't signed in to Upsy. Run openclaw upsy setup.");
  assert.equal(statusMessage(saved, "requires-authorization"), "OpenClaw needs to sign in to Upsy again. Run openclaw upsy setup.");
  assert.equal(
    statusMessage({ ...saved, enabled: false }, "authorized"),
    "Upsy is turned off in OpenClaw. Run openclaw upsy setup to turn it on.",
  );
});
