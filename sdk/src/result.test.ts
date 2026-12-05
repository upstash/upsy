import assert from "node:assert/strict";
import { test } from "node:test";
import { Upsy, UpsyAuthError } from "./index.js";
import { textOf, valueOf } from "./result.js";

const text = (t: string) => ({ type: "text" as const, text: t });

test("a result's structured content comes first", () => {
  assert.deepEqual(valueOf({ content: [text("ignored")], structuredContent: { ok: true } }), { ok: true });
});

test("JSON text comes back parsed, other text as it is", () => {
  assert.deepEqual(valueOf({ content: [text('{"threads":[]}')] }), { threads: [] });
  assert.equal(valueOf({ content: [text("Saved.")] }), "Saved.");
  assert.equal(valueOf({ content: [text("one"), text("two")] }), "one\ntwo");
});

test("images and files come back as their blocks", () => {
  const content = [text("a chart"), { type: "image" as const, data: "AAAA", mimeType: "image/png" }];
  assert.deepEqual(valueOf({ content }), content);
  assert.equal(textOf({ content }), "a chart");
});

test("a key is needed, and has to look like one", () => {
  const saved = process.env.UPSY_API_KEY;
  delete process.env.UPSY_API_KEY;
  try {
    assert.throws(() => new Upsy(), UpsyAuthError);
    assert.throws(() => new Upsy({ apiKey: "sk-something-else" }), /start with upsy_sk_/);
    assert.equal(new Upsy({ apiKey: "upsy_sk_test" }).url, "https://upsy.ai/connect");
  } finally {
    if (saved !== undefined) process.env.UPSY_API_KEY = saved;
  }
});

test("a refused key says so, without trying to sign in", async () => {
  let requests = 0;
  const upsy = new Upsy({
    apiKey: "upsy_sk_test",
    url: "https://upsy.test/connect",
    fetch: async () => {
      requests++;
      return new Response(JSON.stringify({ error: "invalid_token" }), {
        status: 401,
        headers: { "content-type": "application/json", "www-authenticate": 'Bearer resource_metadata="https://upsy.test/.well-known/oauth-protected-resource/connect"' },
      });
    },
  });
  await assert.rejects(upsy.listTools(), UpsyAuthError);
  assert.ok(requests <= 2, `tried ${requests} times`);
});

test("Upsy being briefly unavailable is tried again", async () => {
  let requests = 0;
  const upsy = new Upsy({
    apiKey: "upsy_sk_test",
    url: "https://upsy.test/connect",
    fetch: async () => {
      requests++;
      return new Response("", { status: 503, headers: { "retry-after": "0.01" } });
    },
  });
  await assert.rejects(upsy.listTools());
  assert.equal(requests, 3);
});
