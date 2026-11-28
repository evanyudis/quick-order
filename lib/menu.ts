export type Size = "S" | "M" | "L";

/** `price` is added per unit. Modifiers sharing a `group` are exclusive: one dada request replaces a sayap request. */
export type Modifier = { id: string; label: string; aliases: string[]; price?: number; group?: string };

export type MenuItem = {
  id: string;
  name: string;
  category: "paket" | "burger" | "ayam" | "nasi" | "sides" | "minuman" | "dessert";
  aliases: string[];
  price?: number;
  sizes?: Partial<Record<Size, number>>;
  modifiers?: Modifier[];
  /** What a numbered bundle contains, for the menu and the cart. */
  includes?: string[];
  /** Product photo under /public. Square, one item per frame, same background across the set. */
  photo: string;
};

export type Combo = {
  id: string;
  name: string;
  saving: number;
  slots: { category: MenuItem["category"]; size?: Size }[];
};

const ICE: Modifier[] = [
  { id: "no-ice", label: "Tanpa es", aliases: ["tanpa es", "gak pake es", "nggak pake es", "no ice"], group: "ice" },
  { id: "less-ice", label: "Es sedikit", aliases: ["less ice", "es dikit", "es sedikit"], group: "ice" },
];

// Requesting a chicken piece costs extra, the way Indonesian chains charge for it. No request means a random piece.
// `pieces` scales the surcharge for bundles with more than one piece of chicken.
const PIECES = (pieces = 1): Modifier[] => [
  { id: "dada", label: "Dada", aliases: ["dada", "bagian dada", "request dada"], price: 4000 * pieces, group: "potongan" },
  { id: "paha-atas", label: "Paha atas", aliases: ["paha atas"], price: 3000 * pieces, group: "potongan" },
  { id: "paha-bawah", label: "Paha bawah", aliases: ["paha bawah"], price: 2000 * pieces, group: "potongan" },
  { id: "sayap", label: "Sayap", aliases: ["sayap"], price: 2000 * pieces, group: "potongan" },
];

export const brand = { name: "Burger Ngebut", outlet: "Kemang", table: "12" };

const photo = (id: string) => `/menu/${id}.webp`;

// Prices follow real Indonesian fast-food levels (Rp, tax included), checked against promo
// and menu reports in 2026. Names and photos are original to this project.
export const items: MenuItem[] = [
  // Numbered bundles, ordered by name the way regulars order them ("pahe satu", "pahe dua"). Priced below à la carte.
  { id: "pahe-1", name: "PaHe 1", category: "paket", aliases: ["pahe 1", "pahe satu", "paket hemat 1", "paket hemat satu", "pa he satu", "pahe"], price: 35000, includes: ["Ayam Krispi", "Nasi", "Es Teh M"], modifiers: [...PIECES(1), ...ICE], photo: photo("pahe-1") },
  { id: "pahe-2", name: "PaHe 2", category: "paket", aliases: ["pahe 2", "pahe dua", "paket hemat 2", "paket hemat dua", "pa he dua"], price: 52000, includes: ["2 Ayam Krispi", "Nasi", "Es Teh M"], modifiers: [...PIECES(2), ...ICE], photo: photo("pahe-2") },
  { id: "pahe-spesial", name: "PaHe Spesial", category: "paket", aliases: ["pahe spesial", "pahe special", "paket hemat spesial", "pa he spesial"], price: 40000, includes: ["Ayam Pedas", "Nasi", "Telur", "Es Teh M"], modifiers: [...PIECES(1), ...ICE], photo: photo("pahe-spesial") },
  { id: "burger-keju", name: "Burger Keju", category: "burger", aliases: ["burger keju", "cheeseburger", "cheese burger", "burger"], price: 28000, photo: photo("burger-keju") },
  { id: "double-burger-keju", name: "Double Burger Keju", category: "burger", aliases: ["double burger keju", "double cheeseburger", "double burger", "double"], price: 41000, photo: photo("double-burger-keju") },
  { id: "burger-ayam", name: "Burger Ayam Crispy", category: "burger", aliases: ["burger ayam crispy", "burger ayam", "chicken burger"], price: 32000, photo: photo("burger-ayam") },
  { id: "burger-udang", name: "Burger Udang", category: "burger", aliases: ["burger udang", "shrimp burger", "burger seafood", "udang"], price: 34000, photo: photo("burger-udang") },
  { id: "burger-bacon", name: "Burger Bacon Keju", category: "burger", aliases: ["burger bacon keju", "burger bacon", "bacon"], price: 38000, photo: photo("burger-bacon") },
  { id: "ngebut-spesial", name: "Ngebut Spesial", category: "burger", aliases: ["ngebut spesial", "spesial", "special"], price: 52000, photo: photo("ngebut-spesial") },
  { id: "ayam-goreng", name: "Ayam Goreng Krispi", category: "ayam", aliases: ["ayam goreng krispi", "ayam goreng", "ayam krispi", "ayam"], price: 20000, modifiers: PIECES(), photo: photo("ayam-goreng") },
  { id: "ayam-pedas", name: "Ayam Goreng Pedas", category: "ayam", aliases: ["ayam goreng pedas", "ayam pedas", "ayam spicy"], price: 21000, modifiers: PIECES(), photo: photo("ayam-pedas") },
  { id: "nugget", name: "Chicken Strips", category: "ayam", aliases: ["chicken strips", "strips", "nugget", "nuget", "tenders"], price: 28000, photo: photo("nugget") },
  { id: "nasi", name: "Nasi Putih", category: "nasi", aliases: ["nasi putih", "nasi"], price: 7000, photo: photo("nasi") },
  { id: "kentang", name: "Kentang Goreng", category: "sides", aliases: ["kentang goreng", "kentang", "french fries", "fries"], sizes: { S: 14000, M: 19000, L: 24000 }, photo: photo("kentang") },
  { id: "cola", name: "Cola", category: "minuman", aliases: ["cola", "coca cola", "coke", "kola"], sizes: { S: 11000, M: 14000, L: 17000 }, modifiers: ICE, photo: photo("cola") },
  { id: "es-teh", name: "Es Teh Manis", category: "minuman", aliases: ["es teh manis", "es teh", "teh manis", "teh"], sizes: { S: 8000, M: 10000, L: 12000 }, modifiers: ICE, photo: photo("es-teh") },
  { id: "jeruk", name: "Jus Jeruk", category: "minuman", aliases: ["jus jeruk", "jeruk", "orange juice"], sizes: { S: 12000, M: 15000, L: 18000 }, modifiers: ICE, photo: photo("jeruk") },
  { id: "kopi-susu", name: "Kopi Susu", category: "minuman", aliases: ["kopi susu", "kopi"], price: 20000, modifiers: ICE, photo: photo("kopi-susu") },
  { id: "air", name: "Air Mineral", category: "minuman", aliases: ["air mineral", "air putih", "aqua", "air"], price: 7000, photo: photo("air") },
  { id: "cone", name: "Es Krim Cone", category: "dessert", aliases: ["es krim cone", "es krim", "cone"], price: 9000, photo: photo("cone") },
  { id: "sundae", name: "Sundae Cokelat", category: "dessert", aliases: ["sundae cokelat", "sundae coklat", "sundae", "sunday"], price: 16000, photo: photo("sundae") },
  { id: "pie", name: "Pie Apel", category: "dessert", aliases: ["pie apel", "apple pie", "pie"], price: 13000, photo: photo("pie") },
];

export const combos: Combo[] = [
  { id: "paket-burger", name: "Paket Burger", saving: 9000, slots: [{ category: "burger" }, { category: "sides", size: "M" }, { category: "minuman", size: "M" }] },
  { id: "paket-ayam", name: "Paket Ayam", saving: 6000, slots: [{ category: "ayam" }, { category: "nasi" }, { category: "minuman", size: "M" }] },
];

export const byId = Object.fromEntries(items.map((i) => [i.id, i])) as Record<string, MenuItem>;

export function unitPrice(item: MenuItem, size?: Size, mods: string[] = []) {
  const base = item.sizes ? (item.sizes[size ?? "M"] ?? 0) : (item.price ?? 0);
  return base + mods.reduce((sum, id) => sum + (item.modifiers?.find((m) => m.id === id)?.price ?? 0), 0);
}

/** Keeps only modifiers the item has, and only the last one of each exclusive group. */
export function cleanMods(item: MenuItem, ids: string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const mod = item.modifiers?.find((m) => m.id === id);
    if (!mod) continue;
    const clash = mod.group ? out.findIndex((o) => item.modifiers?.find((m) => m.id === o)?.group === mod.group) : out.indexOf(id);
    if (clash >= 0) out.splice(clash, 1);
    out.push(id);
  }
  return out;
}

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
