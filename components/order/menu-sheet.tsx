"use client";

// The menu, as a sheet over the cart. No detail pages: a tap on + is the same add a spoken "satu <item>" makes,
// so the row lands in the cart behind the sheet with the usual motion and can be undone.

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Plus, X } from "lucide-react";
import { items, rupiah, type MenuItem } from "@/lib/menu";
import { ease, ms, spring } from "@/lib/motion";
import { Rolling, Thumb } from "@/components/order/parts";
import type { Order } from "@/components/order/use-order";

const TABS = [
  { id: "paket", label: "Paket", cats: ["paket"] },
  { id: "burger", label: "Burger", cats: ["burger"] },
  { id: "ayam", label: "Ayam", cats: ["ayam"] },
  { id: "pendamping", label: "Nasi & Kentang", cats: ["nasi", "sides"] },
  { id: "minuman", label: "Minuman", cats: ["minuman"] },
  { id: "dessert", label: "Dessert", cats: ["dessert"] },
] as const;
type TabId = (typeof TABS)[number]["id"];

const SHEET: [number, number, number, number] = [0.32, 0.72, 0, 1];
const DIVIDER = "after:absolute after:bottom-0 after:left-[78px] after:right-0 after:h-[var(--hairline)] after:bg-[var(--line)] last:after:hidden";

const price = (item: MenuItem) => (item.sizes ? `mulai ${rupiah(Math.min(...Object.values(item.sizes)))}` : rupiah(item.price ?? 0));

function detail(item: MenuItem) {
  if (item.includes) return item.includes.join(" + ");
  if (item.sizes) return `Ukuran ${Object.keys(item.sizes).join(" / ")}`;
  if (item.modifiers?.some((m) => m.group === "potongan")) return "Bisa request bagian ayam";
  return null;
}

export function MenuSheet({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<TabId>("paket");
  const cats: readonly string[] = TABS.find((t) => t.id === tab)!.cats;
  const list = items.filter((i) => cats.includes(i.category));
  const inCart = (id: string) => order.lines.filter((l) => !l.combo && l.itemId === id).reduce((n, l) => n + l.qty, 0);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-[oklch(0.21_0.02_50/0.32)]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: ms(220), ease: SHEET } }}
            transition={{ duration: ms(300), ease: SHEET }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Menu"
            className="absolute inset-x-0 bottom-0 mx-auto flex h-[82dvh] max-w-[480px] flex-col rounded-t-[24px] bg-[var(--surface)] pt-3"
            initial={reduce ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%", transition: { duration: ms(220), ease: SHEET } }}
            transition={{ duration: ms(300), ease: SHEET }}
          >
            <div className="mx-auto mb-2 h-1 w-9 shrink-0 rounded-full bg-[var(--fill-strong)]" />
            <div className="flex items-center justify-between px-5">
              <p className="text-[17px] font-semibold">Menu</p>
              <button aria-label="Tutup menu" onClick={onClose} className="press -mr-2.5 grid size-11 place-items-center rounded-full text-[var(--muted)]">
                <X size={20} />
              </button>
            </div>

            <div role="tablist" aria-label="Kategori" data-scroll className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] [touch-action:pan-x]">
              {TABS.map((t) => {
                const active = t.id === tab;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className="press relative h-9 shrink-0 rounded-full px-3.5 text-[14px] font-medium"
                  >
                    {active && <motion.span layoutId="menu-tab" className="absolute inset-0 rounded-full bg-[var(--ink)]" transition={reduce ? { duration: 0 } : spring(0.35, 0)} />}
                    <span className={`relative transition-colors duration-150 ${active ? "text-[var(--bg)]" : "text-[var(--muted)]"}`}>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <motion.ul
              key={tab}
              role="tabpanel"
              data-scroll
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3"
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: ms(200), ease: ease() }}
            >
              {list.map((item) => {
                const n = inCart(item.id);
                const sub = detail(item);
                return (
                  <li key={item.id} className={`relative flex items-center gap-3 px-2 py-3 ${DIVIDER}`}>
                    <span className="relative shrink-0">
                      <Thumb itemId={item.id} size={56} />
                      <AnimatePresence>
                        {n > 0 && (
                          <motion.span
                            key="count"
                            aria-label={`${n} di keranjang`}
                            className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--brand)] px-1 text-[12px] font-semibold leading-none text-[var(--on-brand)] shadow-[0_0_0_2px_var(--surface)]"
                            initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, transition: { duration: ms(120) } }}
                            transition={spring(0.35, 0.3)}
                          >
                            <Rolling value={n} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{item.name}</p>
                      {sub && <p className="truncate text-[13px] text-[var(--muted)]">{sub}</p>}
                      <p className="tabular mt-0.5 text-[14px] font-semibold">{price(item)}</p>
                    </div>
                    <button
                      aria-label={`Masukkan ${item.name} ke keranjang`}
                      onClick={() => order.addItem(item.id)}
                      className="press grid size-11 shrink-0 place-items-center rounded-full bg-[var(--fill)] text-[var(--ink)]"
                    >
                      <Plus size={20} />
                    </button>
                  </li>
                );
              })}
            </motion.ul>

            <div className="shrink-0 border-t-[length:var(--hairline)] border-[var(--line)] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
              <button
                onClick={onClose}
                className="press flex h-12 w-full items-center justify-between rounded-full bg-[var(--ink)] px-5 text-[15px] font-semibold text-[var(--bg)]"
              >
                <span>{order.count ? <>Lihat keranjang · <Rolling value={order.count} /> item</> : "Tutup menu"}</span>
                {order.count > 0 && <Rolling value={rupiah(order.total)} className="tabular" />}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
