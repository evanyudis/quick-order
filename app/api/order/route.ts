// POST /api/order — one spoken (or typed) sentence in, validated cart ops out.
// multipart fields: audio? (WAV blob) | text?, cart (JSON), carryover?

import { NextResponse } from "next/server";
import type { Line } from "@/lib/cart";
import { GroqError, interpret, transcribe } from "@/lib/groq";
import { clientId, fromOwnSite, overLimit } from "@/lib/guard";
import { isHallucination, sttPrompt, userMessage } from "@/lib/interpreter";
import { validateOps } from "@/lib/ops";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 1_000_000;
const MAX_TEXT = 500;

type ErrorCode = "forbidden" | "rate_limited" | "bad_request" | "too_large" | "no_key" | "quota_exhausted" | "provider_error";
const STATUS: Record<ErrorCode, number> = {
  forbidden: 403, rate_limited: 429, bad_request: 400, too_large: 413, no_key: 503, quota_exhausted: 429, provider_error: 502,
};
const fail = (code: ErrorCode, message?: string) => NextResponse.json({ error: code, message }, { status: STATUS[code] });

function parseCart(raw: FormDataEntryValue | null): Line[] | null {
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return parsed
      .filter((l) => l && typeof l.id === "string" && typeof l.itemId === "string")
      .map((l) => ({ id: l.id, itemId: l.itemId, qty: Number(l.qty) || 1, size: l.size, mods: Array.isArray(l.mods) ? l.mods : [], rev: 0 }));
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  // The endpoint spends the owner's Groq quota: only the app's own pages may call it, within a small per-client budget.
  // VOICE_DISABLED is the emergency off switch (typed input keeps working through the keyword parser).
  if (process.env.VOICE_DISABLED) return fail("no_key", "Voice is switched off");
  if (!fromOwnSite(request)) return fail("forbidden");
  if (overLimit(clientId(request))) return fail("rate_limited");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("bad_request", "Expected multipart form data");
  }

  const cart = parseCart(form.get("cart"));
  if (!cart) return fail("bad_request", "cart must be a JSON array");
  const carryover = typeof form.get("carryover") === "string" ? (form.get("carryover") as string).slice(0, 200) : "";

  const audio = form.get("audio");
  const text = form.get("text");

  try {
    let transcript: string;
    if (audio instanceof Blob) {
      if (audio.size > MAX_AUDIO_BYTES) return fail("too_large");
      transcript = await transcribe(audio, sttPrompt());
    } else if (typeof text === "string") {
      if (text.length > MAX_TEXT) return fail("too_large");
      transcript = text.trim();
    } else {
      return fail("bad_request", "Send audio or text");
    }

    if (isHallucination(transcript)) {
      return NextResponse.json({ transcript: "", ops: [], carryover, unrecognized: [] });
    }

    const raw = (await interpret(userMessage(transcript, cart, carryover))) as { ops?: unknown; carryover?: unknown; unrecognized?: unknown };
    const { ops, unrecognized } = validateOps(raw.ops, cart);
    const reported = Array.isArray(raw.unrecognized) ? raw.unrecognized.filter((u): u is string => typeof u === "string").slice(0, 5) : [];
    return NextResponse.json({
      transcript,
      ops,
      carryover: typeof raw.carryover === "string" ? raw.carryover.slice(0, 200) : "",
      unrecognized: [...new Set([...reported, ...unrecognized])].slice(0, 5),
    });
  } catch (e) {
    if (e instanceof GroqError) return fail(e.code, e.message);
    return fail("provider_error", e instanceof Error ? e.message : "Unknown error");
  }
}
