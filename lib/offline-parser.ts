// A small keyword parser, used only when the real pipeline is unavailable:
// the `?demo` mode (scripted mic) and typed text when GROQ_API_KEY is not set.
// It emits the same Ops as the LLM path, so the rest of the app cannot tell the difference.

import { byId, cleanMods, items, type MenuItem, type Size } from "@/lib/menu";
import type { Line, Op } from "@/lib/cart";

const NUM: Record<string, number> = {
  satu: 1, se: 1, sebiji: 1, dua: 2, sepasang: 2, tiga: 3, empat: 4, lima: 5,
  enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10,
};
const SIZE: Record<string, Size> = {
  large: "L", besar: "L", gede: "L", l: "L", medium: "M", sedang: "M", m: "M", small: "S", kecil: "S", s: "S",
};
const GENERIC = new Set([" burger ", " ayam ", " pahe "]);

const norm = (t: string) =>
  ` ${t.toLowerCase().replace(/[.,!?;]/g, " | ").replace(/(\w+)nya\b/g, "$1").replace(/\s+/g, " ").trim()} `;

const ALIASES = items
  .flatMap((it) => it.aliases.map((a) => ({ alias: ` ${a} `, item: it })))
  .sort((a, b) => b.alias.length - a.alias.length);

function findItem(seg: string): { item: MenuItem; generic: boolean; alias: string } | null {
  const hit = ALIASES.find((a) => seg.includes(a.alias));
  return hit ? { item: hit.item, generic: GENERIC.has(hit.alias), alias: hit.alias } : null;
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
  const ids = [...new Set(pool.filter((m) => m.aliases.some((a) => seg.includes(` ${a} `))).map((m) => m.id))];
  return item ? cleanMods(item, ids) : ids;
}

type AddOp = Extract<Op, { type: "add" }>;

export function parseOffline(text: string, cart: Line[]): { ops: Op[]; unrecognized: string[] } {
  const ops: Op[] = [];
  const unrecognized: string[] = [];
  const pending: AddOp[] = []; // adds made earlier in this same sentence

  const segments = norm(text)
    .split(/ (?:\||dan|sama|terus|trus|tapi|eh|plus)(?= )/)
    .map((s) => ` ${s.trim()} `)
    .filter((s) => s.trim());

  for (const raw of segments) {
    const seg = raw.replace(/ (mas|mbak|kak|deh|ya|dong|aja|juga|yang) /g, " ").replace(/\s+/g, " ");
    const phrase = raw.trim();
    if (!seg.trim()) continue;

    if (/ (udah|sudah|udh) (itu )?(aja|saja|doang)? /.test(raw) || / itu (aja|saja) /.test(raw)) {
      ops.push({ type: "checkout" });
      continue;
    }

    const found = findItem(seg);
    // The number in "pahe dua" names the bundle, so it must not be read as the quantity.
    const qty = findQty(found ? seg.replace(found.alias, " ") : seg);

    // "yang satu tanpa es": split units off the most recent add.
    if (!found && pending.length) {
      const mods = findMods(seg);
      const last = pending[pending.length - 1];
      if (mods.length) {
        const n = Math.min(qty ?? 1, last.qty);
        if (n >= last.qty) last.modifierIds = [...new Set([...last.modifierIds, ...mods])];
        else {
          last.qty -= n;
          const split: AddOp = { ...last, qty: n, modifierIds: [...new Set([...last.modifierIds, ...mods])] };
          pending.push(split);
          ops.push(split);
        }
        continue;
      }
    }

    if (!found) {
      if (phrase.length > 2) unrecognized.push(phrase);
      continue;
    }
    const { item, generic } = found;

    const matches = (l: { itemId: string }) => (generic ? byId[l.itemId].category === item.category : l.itemId === item.id);
    const inBatch = [...pending].reverse().find(matches);
    const inCart = [...cart].reverse().find((l) => !l.combo && matches(l));

    if (/ (batal|gak jadi|nggak jadi|ga jadi|hapus|cancel) /.test(seg) && inCart) {
      ops.push({ type: "remove", lineId: inCart.id });
      continue;
    }
    if (/ jadi /.test(seg) && qty && (inBatch || inCart)) {
      if (inBatch) inBatch.qty = qty;
      else ops.push({ type: "update", lineId: inCart!.id, qty });
      continue;
    }

    const op: AddOp = {
      type: "add",
      itemId: item.id,
      qty: qty ?? 1,
      size: item.sizes ? findSize(seg) : undefined,
      modifierIds: findMods(seg, item),
      ambiguous: generic ? true : undefined,
    };
    pending.push(op);
    ops.push(op);
  }

  return { ops, unrecognized };
}
