"use client";

// The order screen. A spoken item lands in the cart as a row that springs in from the dock, staggered per sentence.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { rupiah } from "@/lib/menu";
import { BOUNCE, ENTER_MS, ease, ms, spring } from "@/lib/motion";
import { lineTotal, useOrder, type Line, type Order, type Utterance } from "@/components/order/use-order";
import {
  CheckoutSheet, ComboCard, Header, KeyboardButton, MicButton, ReviewChips, Rolling, Stepper, TextComposer, ThinkingDots,
  Thumb, UndoButton, lineMeta, lineTitle, useStickToNewest,
} from "@/components/order/parts";

const DIVIDER = "after:absolute after:bottom-0 after:left-[62px] after:right-0 after:h-[var(--hairline)] after:bg-[var(--line)] last:after:hidden";
const IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];

export default function OrderScreen() {
  const order = useOrder();
  const reduce = !!useReducedMotion();
  const [typing, setTyping] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const listRef = useStickToNewest(order.lines.length);
  const { stagger } = useLanding(order);
  useAutoCheckout(order, setCheckout);

  const recent = order.utterances.slice(-2);

  return (
    <div className="mx-auto flex h-full max-w-[480px] flex-col bg-[var(--bg)]">
      <Header order={order} />
      <section ref={listRef} aria-label="Keranjang" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3">
        {order.lines.length === 0 ? (
          <div className="mt-auto px-2 pb-6">
            <p className="text-[20px] font-semibold tracking-[-0.015em]">Keranjang masih kosong</p>
            <p className="mt-1 text-[15px] text-[var(--muted)]">Tap mic, lalu sebut pesananmu seperti ngomong ke pelayan.</p>
          </div>
        ) : (
          <ul className="mt-auto mb-3 flex flex-col">
            <AnimatePresence initial={false}>
              {order.lines.map((l) => (
                <Row key={l.id} line={l} order={order} reduce={reduce} stagger={stagger[l.id] ?? 0} />
              ))}
            </AnimatePresence>
          </ul>
        )}
        {/* The combo offer is part of the order, so it sits at the end of the cart, not in the dock. */}
        <ComboCard order={order} />
      </section>

      <div className="border-t-[length:var(--hairline)] border-[var(--line)] bg-[var(--bg)] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-4">

        {/* transcript: the sentence being spoken + the one before it */}
        <div className="relative mb-3 h-[68px] overflow-hidden px-1" aria-live="polite">
          {order.error && order.phase === "idle" ? (
            <p role="alert" className="pt-1 text-[15px] leading-snug text-[var(--review)]">{order.error}</p>
          ) : recent.length === 0 ? (
            <p className="pt-5 text-[15px] text-[var(--faint)]">{order.phase === "listening" ? "Mendengarkan…" : "Contoh: “dua burger keju, kentang large satu”"}</p>
          ) : (
            <div className="flex h-full flex-col justify-end">
              <AnimatePresence initial={false} mode="popLayout">
                {recent.map((u) => (
                  <Sentence key={u.id} u={u} current={u === recent[recent.length - 1]} reduce={reduce} />
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {order.lines.length > 0 && !typing && (
          <div className="mb-3 flex items-center gap-2">
            <div className="min-w-0 flex-1 px-1">
              <p className="text-[12px] text-[var(--muted)]">
                <Rolling value={order.count} /> item
              </p>
              <Rolling value={rupiah(order.total)} className="text-[18px] font-semibold" />
            </div>
            <UndoButton order={order} />
            <button
              onClick={() => setCheckout(true)}
              disabled={order.phase === "listening"}
              className="press h-11 rounded-full bg-[var(--ink)] px-5 text-[15px] font-semibold text-[var(--bg)] disabled:bg-[var(--fill-strong)] disabled:text-[var(--muted)]"
            >
              Bayar
            </button>
          </div>
        )}

        {typing ? (
          <TextComposer order={order} onClose={() => setTyping(false)} />
        ) : (
          <div className="flex items-center justify-between">
            <KeyboardButton onClick={() => setTyping(true)} />
            <MicButton order={order} />
            <span className="size-12" />
          </div>
        )}
      </div>

      <CheckoutSheet order={order} open={checkout} onClose={() => setCheckout(false)} />
    </div>
  );
}

/* ---------------- transcript sentence ---------------- */

function Sentence({ u, current, reduce }: { u: Utterance; current: boolean; reduce: boolean }) {
  return (
    <motion.div
      layout={reduce ? false : "position"}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10, transition: { duration: ms(160), ease: ease() } }}
      transition={{ duration: ms(220), ease: ease(), layout: { duration: ms(260), ease: IN_OUT } }}
    >
      <div className="flex items-end gap-2">
        <p
          className={current ? "min-w-0 text-[18px] font-medium leading-snug" : "min-w-0 truncate text-[14px] leading-snug text-[var(--muted)]"}
          style={{ transition: "color 200ms ease" }}
        >
          {u.words.slice(0, u.shown).map((w, i) => (
            <motion.span
              key={i}
              initial={reduce ? false : { opacity: 0, filter: "blur(3px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: ms(200), ease: ease() }}
            >
              {w}{" "}
            </motion.span>
          ))}
          {u.state === "thinking" && current && <ThinkingDots />}
        </p>
      </div>
      {current && u.state === "done" && u.misses.length > 0 && (
        <p className="text-[13px] text-[var(--review)]">Belum ada di menu: {u.misses.join(", ")}</p>
      )}
    </motion.div>
  );
}

/* ---------------- cart row ---------------- */

function RowBody({ line, thumb }: { line: Line; thumb?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {thumb ?? <Thumb itemId={line.itemId} />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{lineTitle(line)}</p>
        <p className="text-[13px] leading-snug text-[var(--muted)]">
          <Rolling value={rupiah(lineTotal(line))} />
          {lineMeta(line) && ` · ${lineMeta(line)}`}
          {line.review && <span className="text-[var(--review)]"> · {line.review.kind === "item" ? "pilih jenis" : "pilih ukuran"}</span>}
        </p>
      </div>
    </div>
  );
}

function Row({ line, order, reduce, stagger }: { line: Line; order: Order; reduce: boolean; stagger: number }) {
  const thumb = !reduce ? (
    <motion.span
      className="block shrink-0"
      initial={{ scale: 0.5, rotate: -8 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ ...spring(0.5, 0.35), delay: stagger * 0.07 + 0.06 }}
    >
      <Thumb itemId={line.itemId} />
    </motion.span>
  ) : undefined;

  return (
    <motion.li
      layout={reduce ? false : true}
      initial={reduce ? false : { opacity: 0, y: 40, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, transition: { duration: ms(150), ease: ease() } }}
      transition={{ ...spring(0.55, Math.max(BOUNCE, 0.25)), delay: stagger * 0.07, layout: { duration: ms(ENTER_MS), ease: IN_OUT } }}
      className={`relative px-2 py-3 ${DIVIDER}`}
    >
      {!reduce && line.rev > 0 && (
        <motion.span
          key={line.rev}
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[14px] bg-[var(--brand-soft)]"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: ms(1200), delay: ms(150), ease: "easeOut" }}
        />
      )}
      <div className="relative flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <RowBody line={line} thumb={thumb} />
        </div>
        <Stepper line={line} order={order} />
      </div>
      <div className="relative pl-[60px]">
        <ReviewChips line={line} order={order} />
      </div>
    </motion.li>
  );
}

/* ---------------- choreography state ---------------- */

/** Stagger index for the lines a just-finished sentence added, in the order they were added. */
function useLanding(order: Order) {
  const seen = useRef(new Set(order.lines.map((l) => l.id)));
  const fresh = order.lines.filter((l) => !seen.current.has(l.id) && !l.combo).map((l) => l.id);
  const stagger: Record<string, number> = {};
  fresh.forEach((id, i) => (stagger[id] = i));

  useEffect(() => {
    order.lines.forEach((l) => seen.current.add(l.id));
  }, [order.lines]);

  return { stagger };
}

/** "Udah itu aja" ends the session and opens the summary, unless something still needs an answer. */
function useAutoCheckout(order: Order, open: (v: boolean) => void) {
  useEffect(() => {
    if (!order.checkoutReady || !order.lines.length) return;
    const t = window.setTimeout(() => {
      order.stop();
      if (!order.lines.some((l) => l.review)) open(true);
    }, 900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.checkoutReady]);
}
