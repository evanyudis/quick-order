import assert from "node:assert/strict";
import { test } from "node:test";
import { applyOps, cartTotal, type Line } from "@/lib/cart";
import { parseOffline } from "@/lib/offline-parser";

let n = 0;
const id = () => `o${++n}`;
function say(cart: Line[], text: string) {
  const { ops, unrecognized } = parseOffline(text, cart);
  return { ...applyOps(cart, ops, id), unrecognized };
}

test("the demo script builds the expected cart", () => {
  let cart: Line[] = [];
  for (const s of ["Dua burger keju", "kentangnya yang large satu", "cola dua, yang satu tanpa es", "eh burgernya jadi tiga", "sama sundae satu"]) cart = say(cart, s).lines;
  const view = cart.map((l) => `${l.qty} ${l.itemId} ${l.size ?? ""} ${l.mods.join("+")}`.trim());
  assert.deepEqual(view, ["3 burger-keju", "1 kentang L", "1 cola M", "1 cola M no-ice", "1 sundae"]);
  assert.equal(cart.filter((l) => l.review?.kind === "size").length, 2, "unsized colas ask which size");
});

test("'udah itu aja' checks out", () => {
  assert.equal(say([], "udah itu aja").checkout, true);
});

test("'batal' removes a line and unknown words are reported", () => {
  const cart = say([], "satu cola").lines;
  const r = say(cart, "batal colanya, sama pizza");
  assert.equal(r.lines.length, 0);
  assert.deepEqual(r.unrecognized, ["pizza"]);
});

test("a bare 'burger' is flagged ambiguous", () => {
  const { lines } = say([], "burger satu");
  assert.equal(lines[0].review?.kind, "item");
  assert.equal(cartTotal(lines) > 0, true);
});

test("the number in a bundle name is not the quantity", () => {
  const view = (t: string) => say([], t).lines.map((l) => `${l.qty} ${l.itemId}`);
  assert.deepEqual(view("pahe dua"), ["1 pahe-2"]);
  assert.deepEqual(view("pahe satu dua"), ["2 pahe-1"]);
  assert.deepEqual(view("dua pahe spesial"), ["2 pahe-spesial"]);
});

test("a bare 'pahe' asks which bundle, and a chicken piece is picked up as a request", () => {
  const pahe = say([], "pahe").lines[0];
  assert.equal(pahe.review?.kind, "item");
  assert.deepEqual(pahe.review?.candidates, ["pahe-1", "pahe-2", "pahe-spesial"]);
  const ayam = say([], "ayam goreng krispi satu dada").lines[0];
  assert.deepEqual(ayam.mods, ["dada"]);
  assert.equal(cartTotal([ayam]), 24000);
});
