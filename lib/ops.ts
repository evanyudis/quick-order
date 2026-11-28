// The interpreter is an LLM, so everything it returns is untrusted input.
// validateOps keeps only what the menu and the current cart can back up and
// reports the rest, so the model can never invent an item.

import { byId, type Size } from "@/lib/menu";
import type { Line, Op } from "@/lib/cart";

export type OpReport = { ops: Op[]; unrecognized: string[] };

const SIZES = new Set<Size>(["S", "M", "L"]);
const MAX_QTY = 20;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const asString = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function asQty(v: unknown, fallback: number | undefined) {
  if (typeof v !== "number" || !Number.isFinite(v)) return fallback;
  return Math.min(MAX_QTY, Math.max(0, Math.round(v)));
}

export function validateOps(raw: unknown, cart: Line[]): OpReport {
  const ops: Op[] = [];
  const unrecognized: string[] = [];
  if (!Array.isArray(raw)) return { ops, unrecognized };

  const lineIds = new Set(cart.map((l) => l.id));
  // Lines created earlier in this same batch are unknown to the model, so only cart lines can be targeted.

  for (const entry of raw.slice(0, 24)) {
    if (!isObject(entry)) continue;
    const type = asString(entry.type);

    if (type === "checkout") {
      ops.push({ type: "checkout" });
    } else if (type === "clear") {
      ops.push({ type: "clear" });
    } else if (type === "remove") {
      const lineId = asString(entry.lineId);
      if (lineIds.has(lineId)) ops.push({ type: "remove", lineId });
      else unrecognized.push(lineId || "remove");
    } else if (type === "update") {
      const lineId = asString(entry.lineId);
      if (!lineIds.has(lineId)) {
        unrecognized.push(lineId || "update");
        continue;
      }
      const line = cart.find((l) => l.id === lineId)!;
      const item = byId[line.itemId];
      const op: Extract<Op, { type: "update" }> = { type: "update", lineId };
      const qty = asQty(entry.qty, undefined);
      if (qty !== undefined) op.qty = qty;
      const size = asString(entry.size) as Size;
      if (SIZES.has(size) && item?.sizes?.[size] !== undefined) op.size = size;
      if (Array.isArray(entry.modifierIds)) {
        const allowed = new Set(item?.modifiers?.map((m) => m.id));
        op.modifierIds = entry.modifierIds.filter((m): m is string => typeof m === "string" && allowed.has(m));
      }
      ops.push(op);
    } else if (type === "add") {
      const itemId = asString(entry.itemId);
      const item = byId[itemId];
      if (!item) {
        unrecognized.push(itemId || "add");
        continue;
      }
      const size = asString(entry.size) as Size;
      const allowed = new Set(item.modifiers?.map((m) => m.id));
      ops.push({
        type: "add",
        itemId,
        qty: Math.max(1, asQty(entry.qty, 1) ?? 1),
        size: SIZES.has(size) && item.sizes?.[size] !== undefined ? size : undefined,
        modifierIds: Array.isArray(entry.modifierIds) ? entry.modifierIds.filter((m): m is string => typeof m === "string" && allowed.has(m)) : [],
        ambiguous: entry.ambiguous === true ? true : undefined,
      });
    }
  }

  return { ops, unrecognized };
}
