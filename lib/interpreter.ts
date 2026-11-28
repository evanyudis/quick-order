// Prompt and schema for the LLM that turns one spoken sentence into cart ops.
// Keep the prompt under ~1.2K tokens: Groq's free tier is limited by tokens per minute.

import { items } from "@/lib/menu";
import { cartSummary, type Line } from "@/lib/cart";

/** Whisper's `prompt` biases spelling toward words it is likely to hear. */
export function sttPrompt() {
  return `Pesanan makanan di restoran: ${items.map((i) => i.name).join(", ")}. Ukuran small, medium, large. Tanpa es. Potongan dada, paha atas, paha bawah, sayap.`;
}

const catalog = () =>
  items
    .map((i) => {
      const parts = [i.id, i.name];
      if (i.aliases.length > 1) parts.push(`alias: ${i.aliases.filter((a) => a !== i.name.toLowerCase()).slice(0, 3).join("/")}`);
      if (i.sizes) parts.push(`size: ${Object.keys(i.sizes).join("/")}`);
      if (i.modifiers) parts.push(`mod: ${i.modifiers.map((m) => m.id).join("/")}`);
      return parts.join(" | ");
    })
    .join("\n");

export const SYSTEM_PROMPT = `Kamu mengubah ucapan pelanggan restoran (Indonesia, kadang campur Inggris) menjadi operasi keranjang. Balas JSON saja.

MENU (id | nama | alias | size | mod):
${catalog()}

Operasi (field "type"):
- add: itemId, qty (default 1), size (S/M/L, hanya jika item punya size dan pelanggan menyebut), modifierIds (hanya dari mod item itu), ambiguous (true jika pelanggan hanya bilang "burger" tanpa jenis, pakai itemId burger-keju; atau "pahe" tanpa nomor, pakai pahe-1).
- update: lineId dari KERANJANG, qty/size/modifierIds yang berubah; yang tidak berubah null. Dipakai untuk koreksi ("jadi tiga", "ganti besar").
- Field yang tidak dipakai suatu operasi diisi null.
- remove: lineId. Untuk "batal", "gak jadi".
- clear: kosongkan semuanya.
- checkout: pelanggan selesai ("udah itu aja", "itu aja", "sudah").

Aturan:
- Angka sesudah "pahe" adalah nomor paket, bukan jumlah: "pahe dua satu" = pahe-2 qty 1, "dua pahe satu" = pahe-1 qty 2.
- Potongan ayam (dada, paha atas, paha bawah, sayap) adalah modifier, satu per baris. Untuk ayam di dalam paket, pasang di baris paket itu; jangan buat item ayam baru.
- Angka kata: satu=1, dua=2, tiga=3, dst. "sepasang"=2.
- Modifier hanya untuk sebagian ("cola dua, yang satu tanpa es"): add cola qty 1 tanpa modifier, lalu add cola qty 1 dengan modifier tanpa es.
- Koreksi menyentuh baris yang sudah ada di KERANJANG lewat lineId. Jangan membuat baris baru untuk koreksi.
- Cocokkan ke nama atau alias secara longgar: beda ejaan, urutan kata, atau salah dengar ("cokelat"/"coklat", "pie apel"/"apple pie") tetap item yang sama.
- Item di luar menu: jangan dibuat, taruh frasa aslinya di "unrecognized".
- Kalimat terpotong di akhir (diakhiri angka atau "dan/sama"): jangan diproses, taruh potongan itu di "carryover". Selain itu carryover = "".
- Jangan pernah mengarang itemId atau lineId.

Contoh:
Keranjang: [] | "dua burger keju, kentang large" -> {"ops":[{"type":"add","itemId":"burger-keju","qty":2,"modifierIds":[]},{"type":"add","itemId":"kentang","qty":1,"size":"L","modifierIds":[]}],"carryover":"","unrecognized":[]}
Keranjang: [{"lineId":"l1","itemId":"burger-keju","qty":2}] | "eh burgernya jadi tiga" -> {"ops":[{"type":"update","lineId":"l1","qty":3}],"carryover":"","unrecognized":[]}
Keranjang: [] | "sama colanya dua" -> {"ops":[{"type":"add","itemId":"cola","qty":2,"modifierIds":[]}],"carryover":"","unrecognized":[]}`;

export const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ops", "carryover", "unrecognized"],
  properties: {
    ops: {
      type: "array",
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        // Strict mode (constrained decoding) needs every key listed; a field that does not apply is null.
        required: ["type", "itemId", "lineId", "qty", "size", "modifierIds", "ambiguous"],
        properties: {
          type: { type: "string", enum: ["add", "update", "remove", "clear", "checkout"] },
          itemId: { type: ["string", "null"] },
          lineId: { type: ["string", "null"] },
          qty: { type: ["integer", "null"] },
          size: { type: ["string", "null"], enum: ["S", "M", "L", null] },
          modifierIds: { type: ["array", "null"], items: { type: "string" } },
          ambiguous: { type: ["boolean", "null"] },
        },
      },
    },
    carryover: { type: "string" },
    unrecognized: { type: "array", items: { type: "string" } },
  },
} as const;

export function userMessage(transcript: string, cart: Line[], carryover: string) {
  const text = [carryover.trim(), transcript.trim()].filter(Boolean).join(" ");
  return `KERANJANG: ${JSON.stringify(cartSummary(cart))}\nUCAPAN: ${text}`;
}

/** Whisper invents captions for silence and noise. Drop the well-known ones. */
const HALLUCINATIONS = [
  /terima kasih (telah|sudah) menonton/i,
  /subtitle[sd]? by/i,
  /amara\.org/i,
  /thanks for watching/i,
  /sampai jumpa (di|pada) video/i,
  /^\W*$/,
];

export function isHallucination(text: string) {
  const t = text.trim();
  return t.length < 2 || HALLUCINATIONS.some((re) => re.test(t));
}
