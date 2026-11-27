"use client";

// PROTOTYPE ONLY. A local stand-in for the Groq STT + LLM pipeline so the
// listening → cart moment can be judged without a backend. Deleted after the
// direction is decided.

import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue } from "motion/react";
import { byId, combos, items, unitPrice, type MenuItem, type Size } from "@/lib/menu";

export type Line = {
  id: string;
  itemId: string;
  qty: number;
  size?: Size;
  mods: string[];
  rev: number;
  review?: { kind: "item" | "size"; candidates: string[] };
  combo?: { name: string; parts: string[]; price: number };
};

export type Utterance = {
  id: string;
  words: string[];
  shown: number; // how many words have been "heard" so far
  state: "speaking" | "thinking" | "done";
  hits: string[]; // phrases that produced ops
  misses: string[]; // phrases nothing matched
};

export type Phase = "idle" | "listening";

export const DEMO_SCRIPT = [
  "Dua burger keju",
  "kentangnya yang large satu",
  "cola dua, yang satu tanpa es",
  "eh burgernya jadi tiga",
  "sama sundae satu",
  "udah itu aja",
];

/* ---------------- interpreter (stand-in for the LLM) ---------------- */

const NUM: Record<string, number> = {
  satu: 1, se: 1, sebiji: 1, dua: 2, sepasang: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10,
};
const SIZE: Record<string, Size> = {
  large: "L", besar: "L", gede: "L", l: "L", medium: "M", sedang: "M", m: "M", small: "S", kecil: "S", s: "S",
};

const norm = (t: string) =>
  ` ${t.toLowerCase().replace(/[.,!?;]/g, " | ").replace(/(\w+)nya\b/g, "$1").replace(/\s+/g, " ").trim()} `;

const ALIASES = items
  .flatMap((it) => it.aliases.map((a) => ({ alias: ` ${a} `, item: it })))
  .sort((a, b) => b.alias.length - a.alias.length);

const GENERIC = new Set([" burger ", " ayam "]);

function findItem(seg: string): { item: MenuItem; generic: boolean } | null {
  const hit = ALIASES.find((a) => seg.includes(a.alias));
  return hit ? { item: hit.item, generic: GENERIC.has(hit.alias) } : null;
}
function findQty(seg: string) {
  const d = seg.match(/ (\d+) /);
  if (d) return Number(d[1]);
  for (const w of seg.trim().split(" ")) if (NUM[w]) return NUM[w];
  return null;
}
function findSize(seg: string) {
  for (const w of seg.trim().split(" ")) if (SIZE[w]) return SIZE[w];
  return undefined;
}
function findMods(seg: string, item?: MenuItem) {
  const pool = item?.modifiers ?? items.flatMap((i) => i.modifiers ?? []);
  return [...new Set(pool.filter((m) => m.aliases.some((a) => seg.includes(` ${a} `))).map((m) => m.id))];
}

let uid = 0;
const nextId = () => `l${++uid}`;

export function interpret(text: string, cart: Line[]) {
  let lines = cart.map((l) => ({ ...l }));
  const touched = new Set<string>();
  const hits: string[] = [];
  const misses: string[] = [];
  let checkout = false;
  const lastAdded: string[] = [];

  const segments = norm(text)
    .split(/ (?:\||dan|sama|terus|trus|tapi|eh|plus)(?= )/)
    .map((s) => ` ${s.trim()} `)
    .filter((s) => s.trim());

  for (const raw of segments) {
    const seg = raw.replace(/ (mas|mbak|kak|deh|ya|dong|aja|juga|yang) /g, " ").replace(/\s+/g, " ");
    const phrase = raw.trim();
    if (!seg.trim()) continue;

    if (/ (udah|sudah|udh) (itu )?(aja|saja|doang)? /.test(raw) || / itu (aja|saja) /.test(raw)) {
      checkout = true;
      hits.push(phrase);
      continue;
    }

    const found = findItem(seg);
    const qty = findQty(seg);

    // "yang satu tanpa es" → split one unit off the last line
    if (!found && lastAdded.length) {
      const mods = findMods(seg);
      const target = lines.find((l) => l.id === lastAdded[lastAdded.length - 1]);
      if (mods.length && target) {
        const n = Math.min(qty ?? 1, target.qty);
        if (n >= target.qty) {
          target.mods = [...new Set([...target.mods, ...mods])];
          target.rev++;
          touched.add(target.id);
        } else {
          target.qty -= n;
          target.rev++;
          touched.add(target.id);
          const split: Line = { ...target, id: nextId(), qty: n, mods: [...new Set([...target.mods, ...mods])], rev: 0 };
          lines.splice(lines.indexOf(target) + 1, 0, split);
          touched.add(split.id);
        }
        hits.push(phrase);
        continue;
      }
    }

    if (!found) {
      if (phrase.length > 2) misses.push(phrase);
      continue;
    }
    const { item, generic } = found;

    // corrections: "batal", "jadi tiga"
    const existing = [...lines].reverse().find((l) =>
      !l.combo && (generic ? byId[l.itemId].category === item.category : l.itemId === item.id),
    );
    if (/ (batal|gak jadi|nggak jadi|ga jadi|hapus|cancel) /.test(seg) && existing) {
      lines = lines.filter((l) => l !== existing);
      hits.push(phrase);
      continue;
    }
    if (/ jadi /.test(seg) && existing && qty) {
      existing.qty = qty;
      existing.rev++;
      touched.add(existing.id);
      hits.push(phrase);
      continue;
    }

    const size = item.sizes ? findSize(seg) : undefined;
    const mods = findMods(seg, item);
    let review: Line["review"];
    if (generic) review = { kind: "item", candidates: items.filter((i) => i.category === item.category).map((i) => i.id) };
    else if (item.sizes && !size) review = { kind: "size", candidates: ["S", "M", "L"] };

    const same = lines.find(
      (l) => !l.combo && !l.review && !review && l.itemId === item.id && l.size === (item.sizes ? size : undefined) && l.mods.join() === mods.join(),
    );
    if (same) {
      same.qty += qty ?? 1;
      same.rev++;
      touched.add(same.id);
      lastAdded.push(same.id);
    } else {
      const line: Line = { id: nextId(), itemId: item.id, qty: qty ?? 1, size: item.sizes ? size ?? "M" : undefined, mods, rev: 0, review };
      lines.push(line);
      touched.add(line.id);
      lastAdded.push(line.id);
    }
    hits.push(phrase);
  }

  return { lines, touched: [...touched], hits, misses, checkout };
}

export function lineTotal(l: Line) {
  return (l.combo ? l.combo.price : unitPrice(byId[l.itemId], l.size)) * l.qty;
}

export function findCombo(lines: Line[]) {
  for (const c of combos) {
    const picks = c.slots.map((s) => lines.find((l) => !l.combo && l.review?.kind !== "item" && byId[l.itemId].category === s.category));
    if (picks.every(Boolean)) {
      const parts = picks as Line[];
      const full = parts.reduce((sum, l) => sum + unitPrice(byId[l.itemId], l.size), 0);
      return { combo: c, parts, price: full - c.saving, saving: c.saving };
    }
  }
  return null;
}

/* ---------------- simulation hook ---------------- */

const WORD_MS = 230;
const PAUSE_MS = 700;
const THINK_MS = 650;

export function useOrder() {
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [utterances, setUtterances] = useState<Utterance[]>([]);
  const [undo, setUndo] = useState<{ lines: Line[]; count: number } | null>(null);
  const [checkoutReady, setCheckoutReady] = useState(false);
  const [dismissedCombo, setDismissedCombo] = useState<string | null>(null);
  const level = useMotionValue(0);
  const timers = useRef<number[]>([]);
  const speaking = useRef(false);
  const linesRef = useRef(lines);
  linesRef.current = lines;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // mic level: speech-like noise while speaking, a quiet floor otherwise
  useEffect(() => {
    if (phase !== "listening") {
      level.set(0);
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

  const apply = useCallback((uttId: string, text: string) => {
    const before = linesRef.current;
    const r = interpret(text, before);
    setUtterances((us) => us.map((u) => (u.id === uttId ? { ...u, state: "done", hits: r.hits, misses: r.misses } : u)));
    if (r.touched.length || r.lines.length !== before.length) {
      setUndo({ lines: before, count: Math.max(r.touched.length, 1) });
      linesRef.current = r.lines;
      setLines(r.lines);
    }
    if (r.checkout) setCheckoutReady(true);
  }, []);

  const pushUtterance = (text: string, typed: boolean) => {
    const id = `u${++uid}`;
    const words = text.split(" ");
    setUtterances((us) => [...us.slice(-2), { id, words, shown: typed ? words.length : 0, state: typed ? "thinking" : "speaking", hits: [], misses: [] }]);
    return id;
  };

  const stop = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    speaking.current = false;
    setPhase("idle");
    setUtterances((us) => us.filter((u) => u.state === "done"));
  }, []);

  const startDemo = useCallback(() => {
    stop();
    setPhase("listening");
    let at = 450;
    DEMO_SCRIPT.forEach((text) => {
      let id = "";
      const words = text.split(" ");
      later(() => {
        id = pushUtterance(text, false);
        speaking.current = true;
      }, at);
      words.forEach((_, i) => {
        later(() => setUtterances((us) => us.map((u) => (u.id === id ? { ...u, shown: i + 1 } : u))), at + 120 + i * WORD_MS);
      });
      const end = at + 120 + words.length * WORD_MS;
      later(() => (speaking.current = false), end);
      later(() => setUtterances((us) => us.map((u) => (u.id === id ? { ...u, state: "thinking" } : u))), end + PAUSE_MS);
      later(() => apply(id, text), end + PAUSE_MS + THINK_MS);
      at = end + PAUSE_MS + 250; // keep talking while the last chunk is processed
    });
    later(() => setPhase("idle"), at + THINK_MS + 2200); // long silence → session ends
  }, [apply, stop]);

  const submitText = useCallback(
    (text: string) => {
      const t = text.trim();
      if (!t) return;
      const id = pushUtterance(t, true);
      later(() => apply(id, t), THINK_MS);
    },
    [apply],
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
        id: nextId(),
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
  };

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return {
    lines,
    phase,
    utterances,
    level,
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
    total: lines.reduce((s, l) => s + lineTotal(l), 0),
    count: lines.reduce((s, l) => s + l.qty, 0),
    checkoutReady,
    suggestion,
    dismissSuggestion: () => combo && setDismissedCombo(combo.parts.map((p) => p.id).join()),
    applyCombo,
    startDemo,
    stop,
    submitText,
    setQty,
    setSize,
    resolve,
    reset,
  };
}

export type Order = ReturnType<typeof useOrder>;
