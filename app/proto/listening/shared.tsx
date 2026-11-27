"use client";

// PROTOTYPE ONLY — the Kasir screen pieces every variant shares, so the
// comparison is only about how a spoken item lands in the cart.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useTransform } from "motion/react";
import { ArrowUp, Check, Keyboard, Mic, Square, Undo2, X } from "lucide-react";
import { brand, byId, rupiah, type Size } from "@/lib/menu";
import { lineTotal, type Line, type Order } from "./engine";
import { ease, ms, spring } from "./tune";

/* ---------------- naming ---------------- */

export function lineTitle(l: Line) {
  return l.combo ? l.combo.name : byId[l.itemId].name;
}

export function lineMeta(l: Line) {
  if (l.combo) return l.combo.parts.join(" · ");
  const item = byId[l.itemId];
  const mods = l.mods.map((m) => item.modifiers?.find((x) => x.id === m)?.label).filter(Boolean);
  return [l.size && !l.review && `Ukuran ${l.size}`, ...mods].filter(Boolean).join(" · ");
}

/* ---------------- product photo ---------------- */

/** Product photo. Falls back to a neutral tile while a photo is missing, so the cart never shows a broken image. */
export function Thumb({ itemId, size = 48 }: { itemId: string; size?: number }) {
  const item = byId[itemId];
  const [failed, setFailed] = useState(false);
  return (
    <span
      className="relative block shrink-0 overflow-hidden rounded-[12px] bg-[var(--fill)] outline outline-1 -outline-offset-1 outline-black/10"
      style={{ width: size, height: size }}
    >
      {!failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.photo} alt="" width={size} height={size} onError={() => setFailed(true)} className="size-full object-cover" draggable={false} />
      )}
    </span>
  );
}

/* ---------------- header ---------------- */

export function Header({ order }: { order: Order }) {
  return (
    <header className="flex items-center justify-between px-5 pb-2 pt-3">
      <div>
        <p className="text-[17px] font-bold tracking-[-0.01em] text-[var(--brand)]">{brand.name}</p>
        <p className="text-[13px] text-[var(--muted)]">Meja {brand.table} · {brand.outlet}</p>
      </div>
      {order.lines.length > 0 && (
        <button onClick={order.reset} className="press -mr-2 h-11 rounded-full px-3 text-[14px] text-[var(--muted)]">
          Mulai ulang
        </button>
      )}
    </header>
  );
}

/* ---------------- numbers ---------------- */

/** Number or price that rolls vertically when it changes. */
export function Rolling({ value, className = "" }: { value: number | string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <span className={`relative inline-grid overflow-hidden tabular ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reduce ? false : { y: "60%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { y: "-60%", opacity: 0 }}
          transition={{ duration: ms(220), ease: ease() }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** "+1" / "−2" that rises off the counter when a spoken change alters the qty. */
function useQtyDelta(line: Line) {
  const prev = useRef(line.qty);
  const [delta, setDelta] = useState<{ n: number; key: number } | null>(null);
  useEffect(() => {
    if (line.qty !== prev.current) setDelta({ n: line.qty - prev.current, key: line.rev });
    prev.current = line.qty;
  }, [line.qty, line.rev]);
  return delta;
}

export function Stepper({ line, order }: { line: Line; order: Order }) {
  const reduce = useReducedMotion();
  const delta = useQtyDelta(line);
  return (
    <div className="relative flex shrink-0 items-center rounded-full bg-[var(--fill)]">
      <button aria-label={line.qty === 1 ? `Hapus ${lineTitle(line)}` : `Kurangi ${lineTitle(line)}`} onClick={() => order.setQty(line.id, line.qty - 1)} className="press grid size-10 place-items-center rounded-full text-[18px]">
        −
      </button>
      <motion.span
        key={line.rev}
        className="grid w-5 place-items-center text-[15px] font-semibold"
        initial={reduce || line.rev === 0 ? false : { scale: 1.35 }}
        animate={{ scale: 1 }}
        transition={spring(0.4, 0.35)}
      >
        <Rolling value={line.qty} />
      </motion.span>
      <button aria-label={`Tambah ${lineTitle(line)}`} onClick={() => order.setQty(line.id, line.qty + 1)} className="press grid size-10 place-items-center rounded-full text-[18px]">
        +
      </button>
      {!reduce && (
        <AnimatePresence>
          {delta && (
            <motion.span
              key={delta.key}
              aria-hidden
              className="pointer-events-none absolute -top-3 left-1/2 rounded-full bg-[var(--brand)] px-1.5 py-0.5 text-[12px] font-semibold leading-none text-[var(--on-brand)] tabular"
              initial={{ opacity: 0, y: 6, x: "-50%", scale: 0.8 }}
              animate={{ opacity: [0, 1, 1, 0], y: [6, -4, -10, -18], x: "-50%", scale: 1 }}
              transition={{ duration: ms(1100), times: [0, 0.15, 0.7, 1], ease: "easeOut" }}
            >
              {delta.n > 0 ? `+${delta.n}` : `−${-delta.n}`}
            </motion.span>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

/* ---------------- review ---------------- */

export function ReviewChips({ line, order }: { line: Line; order: Order }) {
  if (!line.review) return null;
  const options =
    line.review.kind === "item"
      ? line.review.candidates.map((id) => ({ value: id, label: byId[id].name, aria: undefined }))
      : (["S", "M", "L"] as Size[]).map((s) => ({ value: s, label: s, aria: `Ukuran ${s}` }));
  return (
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={line.review.kind === "item" ? "Pilih burger" : "Pilih ukuran"}>
      {options.map((o) => (
        <button
          key={o.value}
          aria-label={o.aria}
          onClick={() => (line.review!.kind === "item" ? order.resolve(line.id, o.value) : order.setSize(line.id, o.value as Size))}
          className="press h-10 min-w-10 rounded-full px-3.5 text-[14px] font-medium shadow-[inset_0_0_0_1px_var(--line-strong)]"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------------- combo ---------------- */

export function ComboCard({ order }: { order: Order }) {
  const reduce = useReducedMotion();
  const s = order.suggestion;
  return (
    <AnimatePresence initial={false}>
      {s && order.phase === "idle" && (
        <motion.div
          key={s.parts.map((p) => p.id).join()}
          initial={reduce ? false : { opacity: 0, y: 8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: ms(150), ease: ease() } }}
          transition={{ duration: ms(260), ease: ease() }}
          className="mb-3 rounded-[16px] bg-[var(--yellow)] p-3"
        >
          <p className="text-[15px] font-semibold">
            Jadikan {s.combo.name}, hemat <span className="tabular">{rupiah(s.saving)}</span>
          </p>
          <p className="mt-0.5 truncate text-[13px] text-[oklch(0.2_0.01_27/0.72)]">{s.parts.map((p) => byId[p.itemId].name).join(" + ")}</p>
          <div className="mt-2.5 flex gap-2">
            <button onClick={order.applyCombo} className="press h-10 rounded-full bg-[var(--brand)] px-4 text-[14px] font-semibold text-[var(--on-brand)]">
              Jadikan paket
            </button>
            <button onClick={order.dismissSuggestion} className="press h-10 rounded-full px-3 text-[14px] font-medium text-[var(--ink)]">
              Nggak usah
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- dock controls ---------------- */

export function MicButton({ order }: { order: Order }) {
  const reduce = useReducedMotion();
  const on = order.phase === "listening";
  const ring = useTransform(order.level, [0, 1], [1, 1.5]);
  const ringOpacity = useTransform(order.level, [0, 1], [0.3, 0.14]);
  return (
    <button
      aria-label={on ? "Berhenti mendengarkan" : "Pesan dengan suara"}
      aria-pressed={on}
      onClick={on ? order.stop : order.startDemo}
      className="press relative grid size-16 shrink-0 place-items-center rounded-full bg-[var(--brand)] text-[var(--on-brand)]"
    >
      {on && !reduce && <motion.span aria-hidden className="absolute inset-0 rounded-full bg-[var(--brand)]" style={{ scale: ring, opacity: ringOpacity }} />}
      <span className="relative grid place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={on ? "stop" : "mic"}
            initial={reduce ? false : { opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            transition={{ duration: ms(150), ease: ease() }}
          >
            {on ? <Square size={18} fill="currentColor" /> : <Mic size={26} />}
          </motion.span>
        </AnimatePresence>
      </span>
    </button>
  );
}

export function KeyboardButton({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="Ketik pesanan" onClick={onClick} className="press grid size-12 shrink-0 place-items-center rounded-full text-[var(--muted)]">
      <Keyboard size={22} strokeWidth={1.75} />
    </button>
  );
}

export function UndoButton({ order }: { order: Order }) {
  if (!order.undo || order.phase === "listening") return null;
  return (
    <button onClick={order.undo.run} className="press inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] text-[var(--muted)]">
      <Undo2 size={16} /> Urungkan
    </button>
  );
}

export function TextComposer({ order, onClose }: { order: Order; onClose: () => void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        order.submitText(text);
        setText("");
      }}
    >
      <label className="sr-only" htmlFor="order-text">Tulis pesanan</label>
      <input
        id="order-text"
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="dua burger keju, cola large"
        enterKeyHint="send"
        autoComplete="off"
        className="h-12 min-w-0 flex-1 rounded-full bg-[var(--fill)] px-4 text-[16px] outline-none placeholder:text-[var(--faint)] focus-visible:shadow-[inset_0_0_0_2px_var(--brand)]"
      />
      <button type="submit" aria-label="Kirim" disabled={!text.trim()} className="press grid size-12 place-items-center rounded-full bg-[var(--ink)] text-[var(--bg)] disabled:bg-[var(--fill-strong)] disabled:text-[var(--faint)]">
        <ArrowUp size={20} />
      </button>
      <button type="button" aria-label="Tutup ketik" onClick={onClose} className="press grid size-12 place-items-center rounded-full text-[var(--muted)]">
        <X size={20} />
      </button>
    </form>
  );
}

export function ThinkingDots() {
  const reduce = useReducedMotion();
  return (
    <span role="status" aria-label="Memproses" className="ml-1 inline-flex gap-1 align-middle">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1.5 rounded-full bg-[var(--faint)]"
          animate={reduce ? { opacity: 0.6 } : { opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15, ease: "linear" }}
        />
      ))}
    </span>
  );
}

/** Keep the newest cart line in view when one is added. */
export function useStickToNewest(count: number) {
  const ref = useRef<HTMLElement>(null);
  const prev = useRef(count);
  useEffect(() => {
    const el = ref.current;
    if (el && count > prev.current) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    }
    prev.current = count;
  }, [count]);
  return ref;
}

/* ---------------- checkout (shared, intentionally plain) ---------------- */

const METHODS = ["QRIS", "E-wallet", "Di kasir"] as const;

export function CheckoutSheet({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [method, setMethod] = useState<(typeof METHODS)[number]>("QRIS");
  const [sent, setSent] = useState(false);
  const curve: [number, number, number, number] = [0.32, 0.72, 0, 1];
  return (
    <AnimatePresence onExitComplete={() => setSent(false)}>
      {open && (
        <div className="fixed inset-0 z-40">
          <motion.div
            className="absolute inset-0 bg-[oklch(0.21_0.02_50/0.32)]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: ms(220), ease: curve } }}
            transition={{ duration: ms(300), ease: curve }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={sent ? "Pesanan terkirim" : "Ringkasan pesanan"}
            className="absolute inset-x-0 bottom-0 mx-auto max-w-[480px] rounded-t-[24px] bg-[var(--surface)] px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-3"
            initial={reduce ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%", transition: { duration: ms(220), ease: curve } }}
            transition={{ duration: ms(300), ease: curve }}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-[var(--fill-strong)]" />
            {sent ? (
              <div className="pb-2 pt-4 text-center">
                <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[var(--ink)] text-white">
                  <Check size={22} />
                </span>
                <p className="text-[22px] font-semibold tracking-[-0.01em]">Pesanan masuk dapur</p>
                <p className="mt-1 text-[16px] text-[var(--muted)]">Diantar ke Meja {brand.table}, kira-kira 12 menit.</p>
                <button onClick={() => { onClose(); order.reset(); }} className="press mt-6 h-12 w-full rounded-full bg-[var(--fill)] text-[15px] font-semibold">
                  Pesan lagi
                </button>
              </div>
            ) : (
              <>
                <p className="mb-3 text-[17px] font-semibold">Pesanan Meja {brand.table}</p>
                <ul className="mb-4 flex max-h-[34dvh] flex-col gap-1.5 overflow-auto">
                  {order.lines.map((l) => (
                    <li key={l.id} className="flex justify-between gap-3 text-[15px]">
                      <span className="min-w-0 truncate">
                        <span className="tabular">{l.qty}×</span> {lineTitle(l)}
                        {l.size && !l.combo ? ` (${l.size})` : ""}
                      </span>
                      <span className="tabular shrink-0">{rupiah(lineTotal(l))}</span>
                    </li>
                  ))}
                </ul>
                <div className="mb-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Metode bayar">
                  {METHODS.map((m) => (
                    <button
                      key={m}
                      role="radio"
                      aria-checked={method === m}
                      onClick={() => setMethod(m)}
                      className="press h-12 rounded-[12px] text-[14px] font-medium"
                      style={{ boxShadow: `inset 0 0 0 ${method === m ? 2 : 1}px ${method === m ? "var(--ink)" : "var(--line-strong)"}` }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <p className="mb-4 text-[13px] text-[var(--muted)]">Demo. Tidak ada pembayaran sungguhan.</p>
                <button onClick={() => setSent(true)} className="press flex h-14 w-full items-center justify-between rounded-full bg-[var(--brand)] px-5 text-[16px] font-semibold text-[var(--on-brand)]">
                  <span>Bayar via {method}</span>
                  <span className="tabular">{rupiah(order.total)}</span>
                </button>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
