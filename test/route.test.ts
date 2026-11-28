import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { POST } from "@/app/api/order/route";
import { LIMIT, resetLimits } from "@/lib/guard";

const realFetch = globalThis.fetch;
let calls: { url: string; body?: unknown }[] = [];

function groq(handlers: { stt?: () => Response; llm?: (body: Record<string, unknown>) => Response }) {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, body: init?.body });
    if (url.endsWith("/audio/transcriptions")) return handlers.stt!();
    if (url.endsWith("/chat/completions")) return handlers.llm!(JSON.parse(String(init!.body)));
    throw new Error(`unexpected fetch ${url}`);
  }) as typeof fetch;
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const llmReply = (content: unknown) => json({ choices: [{ message: { content: JSON.stringify(content) } }] });

function req(fields: Record<string, string | Blob>, headers: Record<string, string> = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return new Request("http://localhost/api/order", { method: "POST", body: form, headers: { origin: "http://localhost", ...headers } });
}

beforeEach(() => {
  process.env.GROQ_API_KEY = "test-key";
  delete process.env.VOICE_DISABLED;
  resetLimits();
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("typed sentence goes through the interpreter and comes back as validated ops", async () => {
  groq({ llm: () => llmReply({ ops: [{ type: "add", itemId: "burger-keju", qty: 2, modifierIds: [] }, { type: "add", itemId: "pizza", qty: 1 }], carryover: "", unrecognized: ["pizza"] }) });
  const res = await POST(req({ text: "dua burger keju sama pizza", cart: "[]" }));
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.transcript, "dua burger keju sama pizza");
  assert.equal(body.ops.length, 1);
  assert.equal(body.ops[0].itemId, "burger-keju");
  assert.deepEqual(body.unrecognized, ["pizza"]);
  assert.equal(calls.length, 1, "text skips speech-to-text");
});

test("audio is transcribed first, then interpreted with the cart and carryover", async () => {
  let seen: Record<string, unknown> = {};
  groq({
    stt: () => json({ text: "burgernya jadi tiga" }),
    llm: (body) => {
      seen = body;
      return llmReply({ ops: [{ type: "update", lineId: "l1", qty: 3 }], carryover: "", unrecognized: [] });
    },
  });
  const cart = JSON.stringify([{ id: "l1", itemId: "burger-keju", qty: 2, mods: [] }]);
  const res = await POST(req({ audio: new Blob([new Uint8Array(2000)], { type: "audio/wav" }), cart, carryover: "dua" }));
  const body = await res.json();
  assert.deepEqual(body.ops, [{ type: "update", lineId: "l1", qty: 3 }]);
  const user = (seen.messages as { role: string; content: string }[])[1].content;
  assert.match(user, /"lineId":"l1"/);
  assert.match(user, /dua burgernya jadi tiga/);
});

test("Whisper hallucinations never reach the cart", async () => {
  groq({ stt: () => json({ text: "Terima kasih telah menonton" }) });
  const res = await POST(req({ audio: new Blob([new Uint8Array(2000)]), cart: "[]" }));
  const body = await res.json();
  assert.equal(body.transcript, "");
  assert.deepEqual(body.ops, []);
  assert.equal(calls.length, 1, "interpreter is skipped");
});

test("the model cannot target a line that is not in the cart", async () => {
  groq({ llm: () => llmReply({ ops: [{ type: "remove", lineId: "l42" }], carryover: "", unrecognized: [] }) });
  const body = await (await POST(req({ text: "batal burgernya", cart: "[]" }))).json();
  assert.deepEqual(body.ops, []);
  assert.deepEqual(body.unrecognized, ["l42"]);
});

test("only the app's own pages may call it, before any Groq call", async () => {
  groq({ llm: () => llmReply({ ops: [], carryover: "", unrecognized: [] }) });
  assert.equal((await POST(req({ text: "burger", cart: "[]" }, { origin: "https://evil.example" }))).status, 403);
  const noOrigin = new Request("http://localhost/api/order", { method: "POST", body: new FormData() });
  assert.equal((await POST(noOrigin)).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await POST(req({ text: "burger", cart: "[]" }))).status, 200);
});

test("each client gets a small budget, and voice can be switched off", async () => {
  groq({ llm: () => llmReply({ ops: [], carryover: "", unrecognized: [] }) });
  const from = (ip: string) => req({ text: "burger", cart: "[]" }, { "x-forwarded-for": ip });
  for (let i = 0; i < LIMIT; i++) assert.equal((await POST(from("1.1.1.1"))).status, 200);
  const over = await POST(from("1.1.1.1"));
  assert.equal(over.status, 429);
  assert.equal((await over.json()).error, "rate_limited");
  assert.equal((await POST(from("2.2.2.2"))).status, 200, "another client is unaffected");

  process.env.VOICE_DISABLED = "1";
  assert.equal((await POST(from("3.3.3.3"))).status, 503);
});

test("oversized audio and text are rejected", async () => {
  groq({});
  assert.equal((await POST(req({ audio: new Blob([new Uint8Array(1_000_001)]), cart: "[]" }))).status, 413);
  assert.equal((await POST(req({ text: "x".repeat(501), cart: "[]" }))).status, 413);
  assert.equal((await POST(req({ cart: "[]" }))).status, 400);
  assert.equal((await POST(req({ text: "burger", cart: "{not json" }))).status, 400);
});

test("missing key, quota and provider failures map to distinct codes", async () => {
  delete process.env.GROQ_API_KEY;
  assert.equal((await POST(req({ text: "burger", cart: "[]" }))).status, 503);

  process.env.GROQ_API_KEY = "test-key";
  groq({ llm: () => json({ error: "rate" }, 429) });
  const quota = await POST(req({ text: "burger", cart: "[]" }));
  assert.equal(quota.status, 429);
  assert.equal((await quota.json()).error, "quota_exhausted");

  groq({ llm: () => json({ error: "boom" }, 500) });
  assert.equal((await POST(req({ text: "burger", cart: "[]" }))).status, 502);
});

test("a model that rejects json_schema falls back to plain JSON mode", async () => {
  let attempt = 0;
  groq({
    llm: (body) => {
      attempt++;
      if ((body.response_format as { type: string }).type === "json_schema") return json({ error: "unsupported" }, 400);
      return llmReply({ ops: [{ type: "checkout" }], carryover: "", unrecognized: [] });
    },
  });
  const body = await (await POST(req({ text: "udah itu aja", cart: "[]" }))).json();
  assert.equal(attempt, 3, "schema, one retry of the schema, then plain JSON");
  assert.deepEqual(body.ops, [{ type: "checkout" }]);
});
