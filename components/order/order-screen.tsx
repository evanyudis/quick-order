"use client";

// The order screen. While the customer talks a wave answers "I hear you"; at each pause a placeholder row
// holds the spot, then the real items spring in from the dock, staggered per sentence. The transcript is
// only a small receipt of what was understood.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimate, useReducedMotion } from "motion/react";
import { rupiah } from "@/lib/menu";
import { BOUNCE, EASE, ENTER_MS, ease, ms, spring } from "@/lib/motion";
import { lineTotal, useOrder, type Line, type Order, type Utterance } from "@/components/order/use-order";
import {
  CheckoutSheet, Composer, ComboCard, EmptyState, Header, KeyboardButton, MicButton, ReviewChips, Rolling, Stepper,
  Thumb, UndoButton, VoiceWave, lineMeta, lineTitle, useStickToNewest,
} from "@/components/order/parts";

const DIVIDER = "after:absolute after:bottom-0 after:left-[62px] after:right-0 after:h-[var(--hairline)] after:bg-[var(--line)] last:after:hidden";
const IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];

export default function OrderScreen() {
  const order = useOrder();
  const reduce = !!useReducedMotion();
  const [typing, setTyping] = useState(false);
  const typedBefore = useRef(false); // the keyboard icon only fades in when it comes back from the composer, never on page load
  useEffect(() => {
    if (typing) typedBefore.current = true;
  }, [typing]);
  const [checkout, setCheckout] = useState(false);
  const pending = order.utterances.filter((u) => u.state === "thinking");
  const listRef = useStickToNewest(order.lines.length + pending.length);
  const { stagger } = useLanding(order);
  useAutoCheckout(order, setCheckout);

  const hasList = order.lines.length > 0 || pending.length > 0;
  const hadList = useRef(false);
  const emptyAgain = !hasList && hadList.current; // back to empty after "Mulai ulang": allowed to animate in
  useEffect(() => {
    if (hasList) hadList.current = true;
  }, [hasList]);

  const live = order.phase === "listening";
  const receipt = [...order.utterances].reverse().find((u) => u.shown > 0);

  return (
    <div className="mx-auto flex h-full max-w-[480px] flex-col bg-[var(--bg)]">
      <Header order={order} />
      <section ref={listRef} aria-label="Keranjang" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3">
        {!hasList ? (
          <motion.div
            className="mt-auto pb-6"
            initial={reduce || !emptyAgain ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: ms(220), ease: ease() }}
          >
            <EmptyState order={order} />
          </motion.div>
        ) : (
          <ul className="mt-auto mb-3 flex flex-col">
            <AnimatePresence initial={false}>
              {order.lines.map((l) => (
                <Row key={l.id} line={l} order={order} reduce={reduce} stagger={stagger[l.id]} />
              ))}
              {pending.map((u) => (
                <PendingRow key={u.id} reduce={reduce} />
              ))}
            </AnimatePresence>
          </ul>
        )}
        {/* The combo offer is part of the order, so it sits at the end of the cart, not in the dock. */}
        <ComboCard order={order} />
      </section>

      <div className="border-t-[length:var(--hairline)] border-[var(--line)] bg-[var(--bg)] px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">

        {/* input strip: the wave while the mic is open, then a small receipt of what was understood; undo and typing live here too */}
        <div className="mb-1 flex items-center gap-1">
          <div className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 px-1" aria-live="polite">
            <AnimatePresence initial={false}>
              {live && (
                <motion.span
                  key="wave"
                  className="shrink-0"
                  initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, transition: { duration: ms(120), ease: ease() } }}
                  transition={{ duration: ms(150), ease: ease() }}
                >
                  <VoiceWave level={order.level} />
                </motion.span>
              )}
            </AnimatePresence>
            <div className="relative flex h-[44px] min-w-0 flex-1 flex-col justify-center overflow-hidden">
              {order.error && order.phase === "idle" ? (
                <p role="alert" className="text-[15px] leading-snug text-[var(--review)]">{order.error}</p>
              ) : receipt ? (
                <AnimatePresence initial={false} mode="popLayout">
                  <Receipt key={receipt.id} u={receipt} reduce={reduce} />
                </AnimatePresence>
              ) : live ? (
                <p className="text-[15px] text-[var(--faint)]">Lagi dengerin…</p>
              ) : null}
            </div>
          </div>
          <UndoButton order={order} />
          {/* fixed slot, so Undo does not shift when the button turns into the composer */}
          <span className="relative block size-11 shrink-0">
            {!typing && <KeyboardButton onClick={() => setTyping(true)} settle={typedBefore.current} />}
          </span>
        </div>

        {/* commit row, always at the very bottom: mic centered, subtotal and Bayar flanking it.
            Typing swaps it for the composer: the keyboard button morphs into the pill and the mic dissolves. */}
        <div className="relative h-16">
          <AnimatePresence initial={false}>
            {!typing && (
              <motion.div
                key="commit"
                className="absolute inset-0 flex items-center"
                initial={reduce ? false : "out"}
                animate="in"
                exit="out"
                variants={{
                  in: { opacity: 1, transition: { duration: reduce ? 0 : ms(220), delay: reduce ? 0 : ms(130), ease: EASE } },
                  out: { opacity: 0, transition: { duration: reduce ? 0 : ms(140), ease: EASE } },
                }}
              >
                <div className="flex min-w-0 flex-1 items-center">
                  <AnimatePresence initial={false}>
                    {order.lines.length > 0 && (
                      <motion.div
                        key="subtotal"
                        className="min-w-0 px-1"
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: ms(120), ease: ease() } }}
                        transition={{ duration: ms(200), ease: ease() }}
                      >
                        <p className="text-[12px] text-[var(--muted)]">
                          <Rolling value={order.count} /> item
                        </p>
                        <Bump value={order.total}>
                          <Rolling value={rupiah(order.total)} className="text-[18px] font-semibold" />
                        </Bump>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <motion.div
                  className="shrink-0"
                  variants={{
                    in: { scale: 1, filter: "blur(0px)", transition: { duration: reduce ? 0 : ms(220), delay: reduce ? 0 : ms(60), ease: EASE } },
                    out: { scale: 0.6, filter: "blur(4px)", transition: { duration: reduce ? 0 : ms(140), ease: EASE } },
                  }}
                >
                  <MicButton order={order} />
                </motion.div>
                <div className="flex min-w-0 flex-1 items-center justify-end">
                  <AnimatePresence initial={false}>
                    {order.lines.length > 0 && (
                      <motion.div
                        key="pay"
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: ms(120), ease: ease() } }}
                        transition={{ duration: ms(200), ease: ease() }}
                      >
                        <button
                          onClick={() => setCheckout(true)}
                          disabled={order.phase !== "idle"}
                          className="press h-11 rounded-full bg-[var(--ink)] px-5 text-[15px] font-semibold text-[var(--bg)] disabled:bg-[var(--fill-strong)] disabled:text-[var(--muted)]"
                        >
                          Bayar
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <Composer order={order} open={typing} onClose={() => setTyping(false)} />
        </div>
      </div>

      <CheckoutSheet order={order} open={checkout} onClose={() => setCheckout(false)} />
    </div>
  );
}

/* ---------------- transcript receipt ---------------- */

/** What was understood, small and muted. The cart is the proof; this only backs it up. */
function Receipt({ u, reduce }: { u: Utterance; reduce: boolean }) {
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, transition: { duration: ms(140), ease: ease() } }}
      transition={{ duration: ms(200), ease: ease() }}
    >
      <p className="truncate text-[15px] leading-snug text-[var(--muted)]">
        {u.words.slice(0, u.shown).map((w, i) => (
          <motion.span
            key={i}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: ms(160), ease: ease(), delay: u.state === "speaking" ? 0 : i * 0.025 }}
          >
            {w}{" "}
          </motion.span>
        ))}
      </p>
      {u.state === "done" && u.misses.length > 0 && (
        <p className="truncate text-[13px] leading-snug text-[var(--review)]">Belum ada di menu: {u.misses.join(", ")}</p>
      )}
    </motion.div>
  );
}

/** Scales a number up for a beat when it changes, so the eye catches the total moving. */
function Bump({ value, children }: { value: number; children: ReactNode }) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const reduce = useReducedMotion();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!reduce && scope.current) void animate(scope.current, { scale: [1, 1.06, 1] }, { duration: ms(320), ease: EASE });
  }, [value, reduce, animate, scope]);
  return (
    <span ref={scope} className="inline-block origin-left">
      {children}
    </span>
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

function Row({ line, order, reduce, stagger: fresh }: { line: Line; order: Order; reduce: boolean; stagger?: number }) {
  // Captured at mount: the index only exists on the render where this line is new.
  const [landing] = useState(fresh);
  const stagger = landing ?? 0;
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
      {!reduce && landing !== undefined && line.rev === 0 && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[14px] bg-[var(--brand-soft)]"
          initial={{ opacity: 0.9 }}
          animate={{ opacity: 0 }}
          transition={{ duration: ms(700), delay: stagger * 0.07 + 0.12, ease: "easeOut" }}
        />
      )}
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

/** Holds the spot where the items of a just-spoken sentence will land, so the pause never looks idle. */
function PendingRow({ reduce }: { reduce: boolean }) {
  return (
    <motion.li
      role="status"
      aria-label="Memproses pesanan"
      layout={reduce ? false : true}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: ms(120), ease: ease() } }}
      transition={{ ...spring(0.5, 0.2), layout: { duration: ms(ENTER_MS), ease: IN_OUT } }}
      className={`relative px-2 py-3 ${DIVIDER}`}
    >
      <div className="pending flex items-center gap-3">
        <span className="block size-12 shrink-0 rounded-[12px] bg-[var(--fill)]" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="block h-3.5 w-[60%] rounded-full bg-[var(--fill)]" />
          <span className="block h-3 w-[35%] rounded-full bg-[var(--fill)]" />
        </div>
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
