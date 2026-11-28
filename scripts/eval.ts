// Interpreter accuracy check against the live Groq API. Run: npm run eval
// Needs GROQ_API_KEY (loaded from .env.local). Text only: it measures the LLM step, not speech-to-text.

import { applyOps, type Line } from "@/lib/cart";
import { interpret } from "@/lib/groq";
import { userMessage } from "@/lib/interpreter";
import { validateOps } from "@/lib/ops";

type Case = { say: string; cart?: Line[]; carryover?: string; expect: string[]; checkout?: boolean };

const line = (id: string, itemId: string, qty: number, size?: Line["size"], mods: string[] = []): Line => ({ id, itemId, qty, size, mods, rev: 0 });

const CASES: Case[] = [
  { say: "dua burger keju", expect: ["2 burger-keju"] },
  { say: "kentang large satu dan cola medium dua", expect: ["1 kentang L", "2 cola M"] },
  { say: "burger ayam crispy satu, chicken strips satu", expect: ["1 burger-ayam", "1 nugget"] },
  { say: "eh burgernya jadi tiga", cart: [line("l1", "burger-keju", 2)], expect: ["3 burger-keju"] },
  { say: "batal colanya", cart: [line("l1", "cola", 1, "M")], expect: [] },
  { say: "cola medium dua, yang satu tanpa es", expect: ["1 cola M", "1 cola M no-ice"] },
  { say: "es teh manis besar tanpa es", expect: ["1 es-teh L no-ice"] },
  { say: "sundae cokelat sama pie apel", expect: ["1 sundae", "1 pie"] },
  { say: "air mineral tiga", expect: ["3 air"] },
  { say: "pizza satu", expect: [] },
  { say: "udah itu aja", expect: [], checkout: true },
  { say: "double burger keju dua, kopi susu satu", expect: ["2 double-burger-keju", "1 kopi-susu"] },
  { say: "two cheeseburgers and a large fries", expect: ["2 burger-keju", "1 kentang L"] },
  { say: "ayam goreng pedas tiga sama nasi tiga", expect: ["3 ayam-pedas", "3 nasi"] },
  { say: "kentangnya ganti large", cart: [line("l1", "kentang", 1, "M")], expect: ["1 kentang L"] },
  { say: "burger satu", expect: ["1 burger-keju ?"] },
  { say: "jus jeruk kecil", expect: ["1 jeruk S"] },
  { say: "burger udang dua", expect: ["2 burger-udang"] },
  { say: "ngebut spesial satu", expect: ["1 ngebut-spesial"] },
  { say: "burger keju", carryover: "dua", expect: ["2 burger-keju"] },
  { say: "tambah satu lagi cola large", cart: [line("l1", "cola", 1, "L")], expect: ["2 cola L"] },
  { say: "hapus semuanya", cart: [line("l1", "burger-keju", 1), line("l2", "cola", 1, "M")], expect: [] },
  { say: "nasi putih satu dan ayam goreng krispi dua", expect: ["2 ayam-goreng", "1 nasi"] },
  { say: "es krim cone dua", expect: ["2 cone"] },
  { say: "pahe dua satu", expect: ["1 pahe-2"] },
  { say: "dua pahe satu", expect: ["2 pahe-1"] },
  { say: "pahe spesial satu, ayamnya paha atas", expect: ["1 pahe-spesial paha-atas"] },
  { say: "ayam goreng krispi dua, request dada", expect: ["2 ayam-goreng dada"] },
];

const view = (lines: Line[]) =>
  lines.map((l) => [l.qty, l.itemId, l.size, ...l.mods.sort(), l.review ? "?" : ""].filter((x) => x !== undefined && x !== "").join(" ")).sort();

let pass = 0;
for (const c of CASES) {
  const cart = c.cart ?? [];
  try {
    const raw = (await interpret(userMessage(c.say, cart, c.carryover ?? ""))) as { ops?: unknown };
    const { ops } = validateOps(raw.ops, cart);
    const r = applyOps(cart, ops, (() => { let n = 0; return () => `e${++n}`; })());
    const got = view(r.lines);
    // A size the customer never said is flagged "?" by the cart; ignore that flag unless the case expects it.
    const normalized = got.map((g) => (c.expect.some((e) => e.endsWith(" ?")) ? g : g.replace(/ \?$/, "")));
    const ok = JSON.stringify(normalized) === JSON.stringify([...c.expect].sort()) && (c.checkout === undefined || r.checkout === c.checkout);
    if (ok) pass++;
    console.log(`${ok ? "PASS" : "FAIL"}  ${c.say}${ok ? "" : `\n      want ${JSON.stringify(c.expect)}\n      got  ${JSON.stringify(normalized)}${c.checkout ? ` checkout=${r.checkout}` : ""}`}`);
  } catch (e) {
    console.log(`ERR   ${c.say}: ${e instanceof Error ? e.message : e}`);
  }
  await new Promise((r) => setTimeout(r, 2200)); // stay under the free tier's requests per minute
}

const rate = pass / CASES.length;
console.log(`\n${pass}/${CASES.length} (${Math.round(rate * 100)}%), target 90%`);
process.exit(rate >= 0.9 ? 0 : 1);
