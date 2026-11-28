// Pure cart logic: the cart shape, the operations the interpreter may emit,
// and the reducer that applies them. No React, no network.

import { byId, cleanMods, combos, items, unitPrice, type Size } from "@/lib/menu";

export type Line = {
  id: string;
  itemId: string;
  qty: number;
  size?: Size;
  mods: string[];
  /** Bumped whenever the line changes, so the UI can flash it. */
  rev: number;
  review?: { kind: "item" | "size"; candidates: string[] };
  combo?: { name: string; parts: string[]; price: number };
};

export type Op =
  | { type: "add"; itemId: string; qty: number; size?: Size; modifierIds: string[]; ambiguous?: boolean }
  | { type: "update"; lineId: string; qty?: number; size?: Size; modifierIds?: string[] }
  | { type: "remove"; lineId: string }
  | { type: "clear" }
  | { type: "checkout" };

let counter = 0;
export const newLineId = () => `l${++counter}`;

export function lineTotal(l: Line) {
  return (l.combo ? l.combo.price : unitPrice(byId[l.itemId], l.size, l.mods)) * l.qty;
}

export function cartTotal(lines: Line[]) {
  return lines.reduce((sum, l) => sum + lineTotal(l), 0);
}

const sameMods = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export type ApplyResult = { lines: Line[]; touched: string[]; checkout: boolean };

/** Applies validated ops in order. Pure: the input cart is never mutated. */
export function applyOps(cart: Line[], ops: Op[], makeId: () => string = newLineId): ApplyResult {
  let lines = cart.map((l) => ({ ...l, mods: [...l.mods] }));
  const touched = new Set<string>();
  let checkout = false;

  for (const op of ops) {
    if (op.type === "checkout") {
      checkout = true;
    } else if (op.type === "clear") {
      lines = [];
    } else if (op.type === "remove") {
      lines = lines.filter((l) => l.id !== op.lineId);
    } else if (op.type === "update") {
      const line = lines.find((l) => l.id === op.lineId);
      if (!line) continue;
      if (op.qty !== undefined && op.qty <= 0) {
        lines = lines.filter((l) => l !== line);
        continue;
      }
      if (op.qty !== undefined) line.qty = op.qty;
      if (op.size) {
        line.size = op.size;
        line.review = line.review?.kind === "size" ? undefined : line.review;
      }
      if (op.modifierIds) line.mods = cleanMods(byId[line.itemId], op.modifierIds);
      line.rev++;
      touched.add(line.id);
    } else {
      const item = byId[op.itemId];
      if (!item) continue;
      const size = item.sizes ? op.size : undefined;
      const mods = cleanMods(item, op.modifierIds);
      const review: Line["review"] = op.ambiguous
        ? { kind: "item", candidates: items.filter((i) => i.category === item.category).map((i) => i.id) }
        : item.sizes && !size
          ? { kind: "size", candidates: ["S", "M", "L"] }
          : undefined;

      const same = review
        ? undefined
        : lines.find((l) => !l.combo && !l.review && l.itemId === item.id && l.size === size && sameMods(l.mods, mods));
      if (same) {
        same.qty += op.qty;
        same.rev++;
        touched.add(same.id);
      } else {
        const line: Line = { id: makeId(), itemId: item.id, qty: op.qty, size: item.sizes ? size ?? "M" : undefined, mods, rev: 0, review };
        lines.push(line);
        touched.add(line.id);
      }
    }
  }

  // Lines removed by a later op must not stay "touched".
  const alive = new Set(lines.map((l) => l.id));
  return { lines, touched: [...touched].filter((id) => alive.has(id)), checkout };
}

/** The one combo offer to show, if the cart holds every slot of a combo. */
export function findCombo(lines: Line[]) {
  for (const c of combos) {
    const picks = c.slots.map((s) => lines.find((l) => !l.combo && l.review?.kind !== "item" && byId[l.itemId].category === s.category));
    if (picks.every(Boolean)) {
      const parts = picks as Line[];
      const full = parts.reduce((sum, l) => sum + unitPrice(byId[l.itemId], l.size, l.mods), 0); // a piece request keeps its surcharge
      return { combo: c, parts, price: full - c.saving, saving: c.saving };
    }
  }
  return null;
}

/** Cart as the interpreter sees it: ids and facts only, no prices. */
export function cartSummary(lines: Line[]) {
  return lines
    .filter((l) => !l.combo)
    .map((l) => ({ lineId: l.id, itemId: l.itemId, qty: l.qty, size: l.size ?? null, modifierIds: l.mods }));
}
