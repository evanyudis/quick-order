// Thin Groq client: Whisper for speech, a chat model for interpretation.
// Both calls go through global fetch so tests can stub the network.

import { RESPONSE_SCHEMA, SYSTEM_PROMPT } from "@/lib/interpreter";

const BASE = "https://api.groq.com/openai/v1";

export class GroqError extends Error {
  constructor(
    public code: "no_key" | "quota_exhausted" | "provider_error",
    message: string,
  ) {
    super(message);
  }
}

const model = {
  stt: () => process.env.GROQ_STT_MODEL || "whisper-large-v3",
  llm: () => process.env.GROQ_LLM_MODEL || "openai/gpt-oss-20b",
};

function key() {
  const k = process.env.GROQ_API_KEY;
  if (!k) throw new GroqError("no_key", "GROQ_API_KEY is not set");
  return k;
}

async function check(res: Response) {
  if (res.ok) return res;
  const body = await res.text().catch(() => "");
  if (res.status === 429) throw new GroqError("quota_exhausted", body.slice(0, 200));
  throw new GroqError("provider_error", `Groq ${res.status}: ${body.slice(0, 200)}`);
}

export async function transcribe(audio: Blob, prompt: string): Promise<string> {
  const form = new FormData();
  form.append("file", audio, "utterance.wav");
  form.append("model", model.stt());
  form.append("language", "id");
  form.append("temperature", "0");
  form.append("response_format", "json");
  form.append("prompt", prompt);
  const res = await check(await fetch(`${BASE}/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${key()}` }, body: form }));
  const json = (await res.json()) as { text?: string };
  return (json.text ?? "").trim();
}

export async function interpret(userMessage: string): Promise<unknown> {
  const request = (responseFormat: unknown) =>
    fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model.llm(),
        temperature: 0,
        // Reasoning tokens count against this budget: at 600 a harder sentence spent it all thinking, emitted no JSON
        // and Groq answered 400 "Failed to validate JSON". 1500 leaves room for the reasoning plus the ops.
        max_tokens: 1500,
        reasoning_effort: process.env.GROQ_REASONING || "medium",
        response_format: responseFormat,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
      }),
    });

  // strict: Groq constrains decoding to the schema, so the output always parses and matches it.
  const schema = { type: "json_schema", json_schema: { name: "cart_ops", strict: true, schema: RESPONSE_SCHEMA } };
  let res = await request(schema);
  // Groq occasionally rejects a generation that strayed from the schema ("Failed to validate JSON"); a second try
  // usually passes. If it fails again, the model may not accept a schema at all: fall back to plain JSON mode.
  if (res.status === 400) res = await request(schema);
  if (res.status === 400) res = await request({ type: "json_object" });
  const json = (await (await check(res)).json()) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content ?? "";
  try {
    return JSON.parse(content);
  } catch {
    throw new GroqError("provider_error", "Interpreter did not return JSON");
  }
}
