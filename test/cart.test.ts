import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOps, cartTotal, findCombo, type Line, type Op } from "@/lib/cart";
import { validateOps } from "@/lib/ops";

let n = 0;
const id = () => `t${++n}`;
const add = (itemId: string, qty = 1, extra: Partial<Extract<Op, { type: "add" }>> = {}): Op => ({ type: "add", itemId, qty, modifierIds: [], ...extra });
const run = (cart: Line[], ops: Op[]) => applyOps(cart, ops, id);

test("add merges identical lines and totals prices", () => {
  const a = run([], [add("burger-keju", 2)]);
  const b = run(a.lines, [add("burger-keju", 1)]);
  assert.equal(b.lines.length, 1);
  assert.equal(b.lines[0].qty, 3);
  assert.equal(cartTotal(b.lines), 3 * 28000);
});

test("sized item without a size defaults to M and asks for review", () => {
  const { lines } = run([], [add("kentang")]);
  assert.equal(lines[0].size, "M");
  assert.equal(lines[0].review?.kind, "size");
  assert.equal(cartTotal(lines), 19000);
});

test("a stated size is priced and not flagged", () => {
  const { lines } = run([], [add("kentang", 1, { size: "L" })]);
  assert.equal(lines[0].review, undefined);
  assert.equal(cartTotal(lines), 24000);
});

test("ambiguous burger is flagged with the burger candidates", () => {
  const { lines } = run([], [add("burger-keju", 1, { ambiguous: true })]);
  assert.equal(lines[0].review?.kind, "item");
  assert.ok(lines[0].review!.candidates.includes("burger-ayam"));
});

test("spoken correction updates the same line instead of adding one", () => {
  const first = run([], [add("burger-keju", 2)]);
  const lineId = first.lines[0].id;
  const second = run(first.lines, [{ type: "update", lineId, qty: 3 }]);
  assert.equal(second.lines.length, 1);
  assert.equal(second.lines[0].qty, 3);
  assert.deepEqual(second.touched, [lineId]);
});

test("update to zero removes, remove and clear empty the cart", () => {
  const first = run([], [add("cola", 1, { size: "M" })]);
  const lineId = first.lines[0].id;
  assert.equal(run(first.lines, [{ type: "update", lineId, qty: 0 }]).lines.length, 0);
  assert.equal(run(first.lines, [{ type: "remove", lineId }]).lines.length, 0);
  assert.equal(run(first.lines, [{ type: "clear" }]).lines.length, 0);
});

test("one cola with ice and one without stay separate lines", () => {
  const { lines } = run([], [add("cola", 1, { size: "M" }), add("cola", 1, { size: "M", modifierIds: ["no-ice"] })]);
  assert.equal(lines.length, 2);
});

test("checkout is reported without touching the cart", () => {
  const r = run([], [{ type: "checkout" }]);
  assert.equal(r.checkout, true);
  assert.equal(r.lines.length, 0);
});

test("applyOps never mutates the input cart", () => {
  const first = run([], [add("burger-keju", 1)]);
  const snapshot = JSON.stringify(first.lines);
  run(first.lines, [add("burger-keju", 4), { type: "remove", lineId: first.lines[0].id }]);
  assert.equal(JSON.stringify(first.lines), snapshot);
});

test("combo is offered only when every slot is present and settled", () => {
  const partial = run([], [add("burger-keju"), add("kentang", 1, { size: "M" })]).lines;
  assert.equal(findCombo(partial), null);
  const full = run(partial, [add("cola", 1, { size: "M" })]).lines;
  const offer = findCombo(full);
  assert.equal(offer?.combo.id, "paket-burger");
  assert.equal(offer?.saving, 9000);
});

test("validateOps drops invented items, sizes, modifiers and lines", () => {
  const cart: Line[] = [{ id: "l1", itemId: "burger-keju", qty: 2, mods: [], rev: 0 }];
  const { ops, unrecognized } = validateOps(
    [
      { type: "add", itemId: "pizza-hawaii", qty: 1 },
      { type: "add", itemId: "burger-keju", qty: 2, size: "L", modifierIds: ["no-ice"] },
      { type: "add", itemId: "cola", qty: 1, size: "L", modifierIds: ["no-ice", "extra-gula"] },
      { type: "update", lineId: "l99", qty: 5 },
      { type: "update", lineId: "l1", qty: 3 },
      { type: "teleport" },
      "nonsense",
    ],
    cart,
  );
  assert.deepEqual(unrecognized, ["pizza-hawaii", "l99"]);
  assert.equal(ops.length, 3);
  assert.deepEqual(ops[0], { type: "add", itemId: "burger-keju", qty: 2, size: undefined, modifierIds: [], ambiguous: undefined });
  assert.deepEqual((ops[1] as Extract<Op, { type: "add" }>).modifierIds, ["no-ice"]);
  assert.equal((ops[1] as Extract<Op, { type: "add" }>).size, "L");
  assert.deepEqual(ops[2], { type: "update", lineId: "l1", qty: 3 });
});

test("validateOps clamps absurd quantities and tolerates non-arrays", () => {
  const { ops } = validateOps([{ type: "add", itemId: "cola", qty: 9999 }], []);
  assert.equal((ops[0] as Extract<Op, { type: "add" }>).qty, 20);
  assert.deepEqual(validateOps("nope", []), { ops: [], unrecognized: [] });
});

test("a chicken piece request adds its surcharge per unit, and bundles scale it per piece", () => {
  const { lines } = run([], [add("ayam-goreng", 2, { modifierIds: ["dada"] }), add("pahe-2", 1, { modifierIds: ["dada"] })]);
  assert.equal(cartTotal([lines[0]]), 2 * (20000 + 4000));
  assert.equal(cartTotal([lines[1]]), 52000 + 2 * 4000, "PaHe 2 has two pieces of chicken");
});

test("only one chicken piece and one ice option survive, the last one said", () => {
  const { ops } = validateOps([{ type: "add", itemId: "pahe-1", qty: 1, modifierIds: ["sayap", "dada", "no-ice", "less-ice"] }], []);
  assert.deepEqual((ops[0] as Extract<Op, { type: "add" }>).modifierIds, ["dada", "less-ice"]);
  const { lines } = run([], [add("ayam-pedas", 1, { modifierIds: ["sayap", "paha-atas"] })]);
  assert.deepEqual(lines[0].mods, ["paha-atas"]);
});

test("a piece request keeps its surcharge when the line joins a combo", () => {
  const { lines } = run([], [add("ayam-goreng", 1, { modifierIds: ["dada"] }), add("nasi"), add("es-teh", 1, { size: "M" })]);
  const offer = findCombo(lines)!;
  assert.equal(offer.price, 20000 + 4000 + 7000 + 10000 - offer.saving);
});
