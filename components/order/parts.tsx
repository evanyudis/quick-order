"use client";

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion, useTime, useTransform, type MotionValue } from "motion/react";
import { ArrowUp, Check, ChevronDown, Keyboard, Mic, Square, Undo2, UtensilsCrossed, X } from "lucide-react";
import { brand, byId, rupiah, type Size } from "@/lib/menu";
import { lineTotal, type Line, type Order } from "@/components/order/use-order";
import { EASE, ease, ms, spring } from "@/lib/motion";

/* ---------------- naming ---------------- */

export function lineTitle(l: Line) {
  return l.combo ? l.combo.name : byId[l.itemId].name;
}

export function lineMeta(l: Line) {
  if (l.combo) return l.combo.parts.join(" · ");
  const item = byId[l.itemId];
  const mods = l.mods.map((m) => item.modifiers?.find((x) => x.id === m)?.label).filter(Boolean);
  return [item.includes?.join(" + "), l.size && !l.review && `Ukuran ${l.size}`, ...mods].filter(Boolean).join(" · ");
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

export function Header({ order, onMenu }: { order: Order; onMenu: () => void }) {
  return (
    <header className="flex items-center justify-between px-5 pb-2 pt-3">
      <div>
        <p className="text-[17px] font-bold tracking-[-0.01em] text-[var(--brand)]">{brand.name}</p>
        <p className="text-[13px] text-[var(--muted)]">Meja {brand.table} · {brand.outlet}</p>
      </div>
      <div className="-mr-1 flex items-center gap-1">
        {order.lines.length > 0 && (
          <button onClick={order.reset} className="press h-11 rounded-full px-3 text-[14px] text-[var(--muted)]">
            Mulai ulang
          </button>
        )}
        <button
          onClick={onMenu}
          className="press relative inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--fill)] pl-3 pr-3.5 text-[14px] font-medium before:absolute before:-inset-1"
        >
          <UtensilsCrossed size={16} strokeWidth={1.75} /> Menu
        </button>
      </div>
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

/* ---------------- chicken piece ---------------- */

/** Optional paid request for a chicken piece. Collapsed by default; the cart meta shows the choice once made. */
export function PieceChips({ line, order }: { line: Line; order: Order }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const pieces = byId[line.itemId].modifiers?.filter((m) => m.group === "potongan") ?? [];
  if (line.combo || line.review || !pieces.length) return null;
  const current = line.mods.find((m) => pieces.some((p) => p.id === m)) ?? null;
  const pick = (id: string | null) => {
    order.setGroupMod(line.id, "potongan", id);
    setOpen(false);
  };
  const chip = (selected: boolean) =>
    `press h-10 rounded-full px-3 text-[13px] font-medium ${selected ? "bg-[var(--ink)] text-[var(--bg)]" : "shadow-[inset_0_0_0_1px_var(--line-strong)]"}`;
  const surcharge = (n: number) => (n % 1000 === 0 ? `+${n / 1000}rb` : `+${rupiah(n)}`);
  return (
    <div>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="press relative -ml-1 mt-0.5 inline-flex h-8 items-center gap-1 rounded-full px-1 text-[13px] text-[var(--muted)] before:absolute before:-inset-y-1.5 before:inset-x-0"
      >
        {current ? "Ganti bagian ayam" : "Pilih bagian ayam"}
        <ChevronDown size={14} className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            className="overflow-hidden"
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0, transition: { duration: ms(160), ease: ease() } }}
            transition={{ duration: ms(220), ease: ease() }}
          >
            <div className="flex flex-wrap gap-2 pb-1 pt-1.5" role="group" aria-label="Pilih bagian ayam">
              <button onClick={() => pick(null)} className={chip(!current)}>Acak</button>
              {pieces.map((p) => (
                <button key={p.id} onClick={() => pick(p.id)} className={chip(current === p.id)}>
                  {p.label} <span className="tabular opacity-60">{surcharge(p.price ?? 0)}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
  const starting = order.phase === "starting";
  const ring = useTransform(order.level, [0, 1], [1, 1.5]);
  const ringOpacity = useTransform(order.level, [0, 1], [0.3, 0.14]);
  return (
    <motion.button
      aria-label={on ? "Berhenti mendengarkan" : "Pesan dengan suara"}
      aria-pressed={on}
      aria-busy={starting}
      disabled={starting}
      onClick={on ? order.stop : order.startMic}
      // circle at rest, rounded square while recording: the shape itself says "this stops now"
      initial={false}
      animate={{ borderRadius: on ? 22 : 32 }}
      transition={{ duration: reduce ? 0 : ms(220), ease: ease() }}
      className="press relative grid size-16 shrink-0 place-items-center bg-[var(--brand)] text-[var(--on-brand)]"
    >
      <AnimatePresence initial={false}>
        {on && !reduce && (
          <motion.span
            key="ring"
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit]"
            exit={{ opacity: 0, transition: { duration: ms(200), ease: ease() } }}
          >
            {/* one-shot ripple: the mic just opened */}
            <motion.span
              className="absolute inset-0 rounded-[inherit] bg-[var(--brand)]"
              initial={{ scale: 1, opacity: 0.35 }}
              animate={{ scale: 1.7, opacity: 0 }}
              transition={{ duration: ms(450), ease: EASE }}
            />
            <motion.span className="absolute inset-0 rounded-[inherit] bg-[var(--brand)]" style={{ scale: ring, opacity: ringOpacity }} />
          </motion.span>
        )}
      </AnimatePresence>
      <span className="relative grid place-items-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={starting ? "starting" : on ? "stop" : "mic"}
            initial={reduce ? false : { opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.25, filter: "blur(4px)" }}
            transition={{ duration: ms(150), ease: ease() }}
          >
            {starting ? (
              <span className="spin block size-6 rounded-full border-2 border-current border-t-transparent" />
            ) : on ? (
              <Square size={18} fill="currentColor" />
            ) : (
              <Mic size={26} />
            )}
          </motion.span>
        </AnimatePresence>
      </span>
    </motion.button>
  );
}

const MORPH = { layout: { duration: ms(300), ease: EASE } };

/** Collapsed state of the composer. It shares `layoutId` with the pill, so Motion morphs one into the other. */
export function KeyboardButton({ onClick, settle }: { onClick: () => void; settle: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      layoutId={reduce ? undefined : "compose"}
      aria-label="Ketik pesanan"
      onClick={onClick}
      style={{ borderRadius: 9999 }}
      transition={MORPH}
      className="press absolute inset-0 grid place-items-center bg-[var(--fill)] text-[var(--muted)]"
    >
      {/* The icon waits for the pill to finish collapsing; stretched mid-morph it would smear. */}
      <motion.span
        initial={reduce || !settle ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: ms(140), delay: ms(160), ease: ease() }}
      >
        <Keyboard size={22} strokeWidth={1.75} />
      </motion.span>
    </motion.button>
  );
}

export function UndoButton({ order }: { order: Order }) {
  if (!order.undo || order.phase !== "idle") return null;
  return (
    <button onClick={order.undo.run} className="press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14px] text-[var(--muted)]">
      <Undo2 size={16} /> Urungkan
    </button>
  );
}

/**
 * The typing region of the commit row. The pill morphs out of the keyboard button; send and close slide in from the
 * right once it has opened. They live outside the pill (send submits it through `form=`), so each can fade out on its
 * own while the pill collapses back.
 */
export function Composer({
  order, open, onClose, draft, setDraft, inputRef,
}: {
  order: Order; open: boolean; onClose: () => void; draft: string; setDraft: (v: string) => void; inputRef: RefObject<HTMLInputElement | null>;
}) {
  const reduce = useReducedMotion();
  const text = draft;
  const close = onClose;
  // The keyboard was already opened inside the tap by a proxy input; hand focus to the real one without closing it.
  useLayoutEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true });
  }, [open, inputRef]);
  const action = (delay: number) => ({
    initial: reduce ? (false as const) : { opacity: 0, x: 20 },
    animate: { opacity: 1, x: 0 },
    exit: reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, x: 12, transition: { duration: ms(140), ease: ease() } },
    transition: { duration: ms(220), delay: reduce ? 0 : ms(delay), ease: ease() },
  });
  return (
    <div className="pointer-events-none absolute inset-0">
      {open && (
        <motion.form
          id="order-form"
          layoutId={reduce ? undefined : "compose"}
          style={{ borderRadius: 9999 }}
          transition={MORPH}
          className="pointer-events-auto absolute inset-y-2 left-0 right-[112px] z-10 bg-[var(--fill)] focus-within:shadow-[inset_0_0_0_2px_var(--brand)] [transition:box-shadow_160ms_ease-out_220ms]"
          onSubmit={(e) => {
            e.preventDefault();
            order.submitText(text);
            setDraft("");
          }}
        >
          <label className="sr-only" htmlFor="order-text">Tulis pesanan</label>
          <motion.input
            id="order-text"
            ref={inputRef}
            value={text}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && close()}
            placeholder="dua burger keju, cola large"
            enterKeyHint="send"
            autoComplete="off"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: ms(160), delay: ms(140), ease: ease() }}
            className="size-full rounded-full bg-transparent px-4 text-[16px] outline-none placeholder:text-[var(--faint)]"
          />
        </motion.form>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.button
            key="send"
            type="submit"
            form="order-form"
            aria-label="Kirim"
            disabled={!text.trim()}
            onMouseDown={(e) => e.preventDefault()} // keep the keyboard up when sending
            {...action(100)}
            className="press pointer-events-auto absolute right-[56px] top-2 grid size-12 place-items-center rounded-full bg-[var(--ink)] text-[var(--bg)] disabled:bg-[var(--fill-strong)] disabled:text-[var(--faint)]"
          >
            <ArrowUp size={20} />
          </motion.button>
        )}
        {open && (
          <motion.button
            key="close"
            type="button"
            aria-label="Tutup ketik"
            onMouseDown={(e) => e.preventDefault()}
            onClick={close}
            {...action(140)}
            className="press pointer-events-auto absolute right-0 top-2 grid size-12 place-items-center rounded-full text-[var(--muted)]"
          >
            <X size={20} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------- voice wave ---------------- */

const BARS = [0.55, 0.85, 1, 0.8, 0.6];

/** Five bars that follow the mic level while the customer talks. Pure transforms off a MotionValue, no re-renders. */
export function VoiceWave({ level }: { level: MotionValue<number> }) {
  const reduce = !!useReducedMotion();
  return (
    <span aria-hidden className="flex h-6 items-center gap-[3px]">
      {BARS.map((m, i) => (
        <WaveBar key={i} level={level} weight={m} phase={i * 1.3} reduce={reduce} />
      ))}
    </span>
  );
}

function WaveBar({ level, weight, phase, reduce }: { level: MotionValue<number>; weight: number; phase: number; reduce: boolean }) {
  const time = useTime();
  // The wobble is multiplied by the level, so bars only dance while there is voice; silence settles them flat.
  const scaleY = useTransform([level, time], ([v, t]: number[]) => {
    const wobble = 0.65 + 0.35 * Math.sin(t / 110 + phase);
    return 0.15 + 0.85 * Math.min(1, v * weight * wobble);
  });
  return <motion.span className="block h-6 w-1 rounded-full bg-[var(--ink)]" style={{ scaleY: reduce ? 0.4 : scaleY }} />;
}

/* ---------------- empty cart ---------------- */

const EXAMPLES = ["dua burger keju", "kentang large satu", "cola tanpa es"];
const FAN = [
  { id: "burger-keju", rotate: -6 },
  { id: "kentang", rotate: 0 },
  { id: "cola", rotate: 6 },
];

export type EmptyDensity = "full" | "compact" | "tight";

/**
 * Shrinks in steps, not continuously, when the keyboard takes the room: compact shrinks the photos and drops the
 * explanation, tight (small phones) drops the photos too. Headline and examples always stay.
 */
export function EmptyState({ order, density, onPick }: { order: Order; density: EmptyDensity; onPick: (text: string) => void }) {
  const reduce = useReducedMotion();
  const live = order.phase !== "idle";
  const t = { duration: reduce ? 0 : ms(240), ease: EASE };
  const photos = density === "full" ? 56 : density === "compact" ? 36 : 0;
  return (
    <div className="px-2">
      <motion.div
        aria-hidden
        className="flex overflow-hidden"
        initial={false}
        animate={{ height: photos, marginBottom: photos ? (density === "full" ? 16 : 10) : 0, opacity: photos ? 1 : 0 }}
        transition={t}
      >
        {FAN.map((f, i) => (
          <motion.span
            key={f.id}
            className="relative block shrink-0 origin-top-left rounded-[12px] shadow-[0_0_0_2px_var(--bg)]"
            initial={false}
            animate={{ scale: density === "full" ? 1 : 36 / 56 }}
            transition={t}
            style={{ rotate: `${f.rotate}deg`, marginLeft: i ? (density === "full" ? -12 : -7) : 0, zIndex: i === 1 ? 1 : 0, width: 56, height: 56, marginRight: density === "full" ? 0 : -20 }}
          >
            <Thumb itemId={f.id} size={56} />
          </motion.span>
        ))}
      </motion.div>
      <p className="text-[20px] font-semibold tracking-[-0.015em]">Mau pesan apa?</p>
      <motion.p
        className="overflow-hidden text-pretty text-[15px] text-[var(--muted)]"
        initial={false}
        animate={{ height: density === "full" ? "auto" : 0, opacity: density === "full" ? 1 : 0, marginTop: density === "full" ? 4 : 0 }}
        transition={t}
      >
        {live ? "Sebut pesananmu. Jeda sebentar tiap selesai satu kalimat." : "Tap mic, lalu sebut pesananmu kayak ngomong ke pelayan."}
      </motion.p>
      <AnimatePresence initial={false}>
        {!live && (
          <motion.div
            key="examples"
            className="mt-4 flex flex-wrap gap-2"
            initial={reduce ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 4, transition: { duration: ms(120), ease: ease() } }}
            transition={{ duration: ms(200), ease: ease() }}
          >
            {EXAMPLES.map((e) => (
              <button
                key={e}
                onMouseDown={(ev) => ev.preventDefault()} // do not steal focus from the input while typing
                onClick={() => onPick(e)}
                className="press h-10 rounded-full px-3.5 text-[14px] font-medium shadow-[inset_0_0_0_1px_var(--line-strong)]"
              >
                “{e}”
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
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
                <ul data-scroll className="mb-4 flex max-h-[34dvh] flex-col gap-1.5 overflow-auto overscroll-contain">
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
