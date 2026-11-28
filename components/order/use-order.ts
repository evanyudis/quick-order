"use client";

// Order state. Sentences reach the cart through POST /api/order (speech-to-text, then an LLM that
// emits cart ops). `?demo` swaps the mic for a scripted one, and typed text falls back to a small
// keyword parser when the server has no GROQ_API_KEY, so the screen works without any setup.

import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue } from "motion/react";
import { byId, type Size } from "@/lib/menu";
import { applyOps, cartTotal, findCombo, lineTotal, newLineId, type ApplyResult, type Line, type Op } from "@/lib/cart";
import { parseOffline } from "@/lib/offline-parser";
import { MicError, startRecorder, type Recorder } from "@/components/order/recorder";

export { lineTotal, type Line };

export type Utterance = {
  id: string;
  words: string[];
  shown: number; // how many words are visible
  state: "speaking" | "thinking" | "done";
  misses: string[]; // phrases the menu could not match
};

export type Phase = "idle" | "starting" | "listening";

export const DEMO_SCRIPT = [
  "Dua burger keju",
  "kentangnya yang large satu",
  "cola dua, yang satu tanpa es",
  "eh burgernya jadi tiga",
  "sama sundae satu",
  "udah itu aja",
];

const WORD_MS = 230;
const PAUSE_MS = 700;
const THINK_MS = 650;

let uid = 0;

class ApiError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

const MESSAGES: Record<string, string> = {
  denied: "Izin mikrofon ditolak. Aktifkan di pengaturan browser, atau ketik pesananmu.",
  unsupported: "Browser ini belum bisa merekam suara. Ketik pesananmu saja.",
  failed: "Mikrofon tidak bisa dipakai. Ketik pesananmu saja.",
  quota_exhausted: "Layanan suara lagi penuh. Tunggu sebentar atau ketik pesananmu.",
  forbidden: "Layanan suara cuma jalan dari situs Quick Order.",
  rate_limited: "Kebanyakan pesanan dalam waktu singkat. Tunggu sebentar atau ketik pesananmu.",
  no_key: "Layanan suara belum aktif. Ketik pesananmu atau tambah ?demo di link.",
  too_large: "Kalimatnya terlalu panjang. Coba dipotong.",
  network: "Koneksi bermasalah. Coba lagi.",
  provider_error: "Layanan suara bermasalah. Coba lagi atau ketik pesananmu.",
};

export function useOrder() {
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [utterances, setUtterances] = useState<Utterance[]>([]);
  const [undo, setUndo] = useState<{ lines: Line[]; count: number } | null>(null);
  const [checkoutReady, setCheckoutReady] = useState(false);
  const [dismissedCombo, setDismissedCombo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const level = useMotionValue(0);
  const timers = useRef<number[]>([]);
  const speaking = useRef(false);
  const recorder = useRef<Recorder | null>(null);
  const startToken = useRef(0); // bumped by stop(), so a mic that finishes opening after a stop is shut again
  const chain = useRef<Promise<void>>(Promise.resolve());
  const carryover = useRef("");
  const linesRef = useRef(lines);
  linesRef.current = lines;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // Scripted mic level for ?demo; the real recorder drives `level` itself.
  useEffect(() => {
    if (phase !== "listening" || recorder.current) {
      if (phase !== "listening") level.set(0);
      return;
    }
    let raf = 0;
    let t = 0;
    const tick = () => {
      t += 1;
      const target = speaking.current ? 0.35 + Math.abs(Math.sin(t / 3.1) * Math.cos(t / 7.3)) * 0.65 : 0.04 + Math.random() * 0.04;
      level.set(level.get() + (target - level.get()) * 0.35);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, level]);

  const commit = useCallback((before: Line[], result: ApplyResult) => {
    if (result.touched.length || result.lines.length !== before.length) {
      setUndo({ lines: before, count: Math.max(result.touched.length, 1) });
      linesRef.current = result.lines;
      setLines(result.lines);
    }
    if (result.checkout) setCheckoutReady(true);
  }, []);

  const patchUtterance = (id: string, patch: Partial<Utterance>) =>
    setUtterances((us) => us.map((u) => (u.id === id ? { ...u, ...patch } : u)));

  const addUtterance = (u: Utterance) => setUtterances((us) => [...us.slice(-2), u]);

  /** Applies ops from either pipeline and settles the utterance that produced them. */
  const settle = useCallback(
    (uttId: string, transcript: string, ops: Op[], unrecognized: string[]) => {
      if (!transcript) {
        setUtterances((us) => us.filter((u) => u.id !== uttId));
        return;
      }
      const words = transcript.split(/\s+/);
      patchUtterance(uttId, { words, shown: words.length, state: "done", misses: unrecognized });
      const before = linesRef.current;
      commit(before, applyOps(before, ops));
    },
    [commit],
  );

  const fail = useCallback((uttId: string, code: string) => {
    setUtterances((us) => us.filter((u) => u.id !== uttId));
    setError(MESSAGES[code] ?? MESSAGES.provider_error);
  }, []);

  /** One sentence through the server. Sequential, so cart ops always apply in the order they were spoken. */
  const send = useCallback(
    (payload: { audio?: Blob; text?: string }, uttId: string) => {
      chain.current = chain.current.then(async () => {
        try {
          const form = new FormData();
          if (payload.audio) form.append("audio", payload.audio, "utterance.wav");
          if (payload.text !== undefined) form.append("text", payload.text);
          form.append(
            "cart",
            JSON.stringify(linesRef.current.filter((l) => !l.combo).map(({ id, itemId, qty, size, mods }) => ({ id, itemId, qty, size, mods }))),
          );
          form.append("carryover", carryover.current);

          let res: Response;
          try {
            res = await fetch("/api/order", { method: "POST", body: form });
          } catch {
            throw new ApiError("network");
          }
          if (!res.ok) throw new ApiError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "provider_error");
          const data = (await res.json()) as { transcript: string; ops: Op[]; carryover: string; unrecognized: string[] };
          carryover.current = data.carryover;
          settle(uttId, data.transcript, data.ops, data.unrecognized);
        } catch (e) {
          const code = e instanceof ApiError ? e.code : "provider_error";
          // Typed text keeps working when voice is unavailable: use the keyword parser instead of failing.
          if (payload.text !== undefined && ["no_key", "network", "rate_limited", "quota_exhausted"].includes(code)) {
            const { ops, unrecognized } = parseOffline(payload.text, linesRef.current);
            settle(uttId, payload.text, ops, unrecognized);
          } else {
            fail(uttId, code);
          }
        }
      });
    },
    [settle, fail],
  );

  const stop = useCallback(() => {
    startToken.current++;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    speaking.current = false;
    recorder.current?.stop();
    recorder.current = null;
    setPhase("idle");
  }, []);

  const startDemo = useCallback(() => {
    stop();
    setError(null);
    setPhase("listening");
    let at = 450;
    DEMO_SCRIPT.forEach((text) => {
      const id = `u${++uid}`;
      const words = text.split(" ");
      later(() => {
        addUtterance({ id, words, shown: 0, state: "speaking", misses: [] });
        speaking.current = true;
      }, at);
      words.forEach((_, i) => later(() => patchUtterance(id, { shown: i + 1 }), at + 120 + i * WORD_MS));
      const end = at + 120 + words.length * WORD_MS;
      later(() => (speaking.current = false), end);
      later(() => patchUtterance(id, { state: "thinking" }), end + PAUSE_MS);
      later(() => {
        const { ops, unrecognized } = parseOffline(text, linesRef.current);
        settle(id, text, ops, unrecognized);
      }, end + PAUSE_MS + THINK_MS);
      at = end + PAUSE_MS + 250; // keep talking while the last sentence is processed
    });
    later(() => setPhase("idle"), at + THINK_MS + 2200); // long silence ends the session
  }, [settle, stop]);

  const startListening = useCallback(async () => {
    stop();
    setError(null);
    carryover.current = "";
    setPhase("starting"); // getUserMedia can take a while, longer when the permission prompt is up
    const token = startToken.current;
    try {
      const rec = await startRecorder({
        onLevel: (v) => level.set(level.get() + (v - level.get()) * 0.5),
        onUtterance: (wav) => {
          const id = `u${++uid}`;
          addUtterance({ id, words: [], shown: 0, state: "thinking", misses: [] });
          send({ audio: wav }, id);
        },
        onSessionEnd: stop,
      });
      if (token !== startToken.current) {
        rec.stop(); // stopped (or the composer opened) while the mic was still starting
        return;
      }
      recorder.current = rec;
      setPhase("listening");
    } catch (e) {
      setPhase("idle");
      setError(MESSAGES[e instanceof MicError ? e.reason : "failed"]);
    }
  }, [level, send, stop]);

  /** The mic button: real recording, or the scripted mic when the URL has ?demo. */
  const startMic = useCallback(() => {
    if (new URLSearchParams(window.location.search).has("demo")) startDemo();
    else void startListening();
  }, [startDemo, startListening]);

  const submitText = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      setError(null);
      const id = `u${++uid}`;
      addUtterance({ id, words: t.split(/\s+/), shown: t.split(/\s+/).length, state: "thinking", misses: [] });
      send({ text: t }, id);
    },
    [send],
  );

  const mutate = useCallback((fn: (ls: Line[]) => Line[]) => {
    setUndo(null);
    setLines((ls) => {
      const next = fn(ls.map((l) => ({ ...l })));
      linesRef.current = next;
      return next;
    });
  }, []);

  const setQty = (id: string, qty: number) =>
    mutate((ls) => (qty <= 0 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty, rev: l.rev + 1 } : l))));

  const resolve = (id: string, value: string) =>
    mutate((ls) =>
      ls.map((l) => {
        if (l.id !== id || !l.review) return l;
        return l.review.kind === "item"
          ? { ...l, itemId: value, review: undefined, rev: l.rev + 1 }
          : { ...l, size: value as Size, review: undefined, rev: l.rev + 1 };
      }),
    );

  /** A tap in the menu: the same add op a spoken "satu <item>" produces, so it lands with the same motion and undo. */
  const addItem = useCallback(
    (itemId: string) => {
      setError(null);
      const before = linesRef.current;
      commit(before, applyOps(before, [{ type: "add", itemId, qty: 1, modifierIds: [] }]));
    },
    [commit],
  );

  /** Swaps the line's modifiers in one exclusive group (e.g. the chicken piece); `id` null clears the group. */
  const setGroupMod = (lineId: string, group: string, id: string | null) =>
    mutate((ls) =>
      ls.map((l) => {
        if (l.id !== lineId) return l;
        const mods = byId[l.itemId].modifiers ?? [];
        const kept = l.mods.filter((m) => mods.find((x) => x.id === m)?.group !== group);
        return { ...l, mods: id ? [...kept, id] : kept, rev: l.rev + 1 };
      }),
    );

  const setSize = (id: string, size: Size) =>
    mutate((ls) => ls.map((l) => (l.id === id ? { ...l, size, review: undefined, rev: l.rev + 1 } : l)));

  const combo = findCombo(lines);
  const suggestion = combo && dismissedCombo !== combo.parts.map((p) => p.id).join() ? combo : null;

  const applyCombo = () => {
    if (!combo) return;
    mutate((ls) => {
      const next = ls
        .map((l) => (combo.parts.some((p) => p.id === l.id) ? { ...l, qty: l.qty - 1, rev: l.rev + 1 } : l))
        .filter((l) => l.qty > 0);
      const label = (l: Line) => byId[l.itemId].name + (l.size ? ` ${l.size}` : "");
      next.push({
        id: newLineId(),
        itemId: combo.parts[0].itemId,
        qty: 1,
        mods: [],
        rev: 0,
        combo: { name: `${combo.combo.name} · ${byId[combo.parts[0].itemId].name}`, parts: combo.parts.slice(1).map(label), price: combo.price },
      });
      return next;
    });
  };

  const reset = () => {
    stop();
    setLines([]);
    linesRef.current = [];
    setUtterances([]);
    setUndo(null);
    setCheckoutReady(false);
    setDismissedCombo(null);
    setError(null);
    carryover.current = "";
  };

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
      recorder.current?.stop();
    },
    [],
  );

  return {
    lines,
    phase,
    utterances,
    level,
    error,
    undo: undo
      ? {
          count: undo.count,
          run: () => {
            linesRef.current = undo.lines;
            setLines(undo.lines);
            setUndo(null);
          },
        }
      : null,
    total: cartTotal(lines),
    count: lines.reduce((sum, l) => sum + l.qty, 0),
    checkoutReady,
    suggestion,
    dismissSuggestion: () => combo && setDismissedCombo(combo.parts.map((p) => p.id).join()),
    applyCombo,
    startMic,
    stop,
    submitText,
    addItem,
    setGroupMod,
    setQty,
    setSize,
    resolve,
    reset,
  };
}

export type Order = ReturnType<typeof useOrder>;
