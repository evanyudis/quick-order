"use client";

// The Kasir screen with three ways for a spoken item to land in the cart.
//   lempar — the item's photo leaves the sentence and flies into its row
//   cetak  — the row is born in the dock where you spoke, then slides up into the cart
//   pantul — rows spring in from the dock, staggered per sentence; no flight

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { rupiah } from "@/lib/menu";
import { lineTotal, type Line, type Order, type Utterance } from "./engine";
import {
  CheckoutSheet, ComboCard, Header, KeyboardButton, MicButton, ReviewChips, Rolling, Stepper, TextComposer, ThinkingDots,
  Thumb, UndoButton, lineMeta, lineTitle, useStickToNewest,
} from "./shared";
import { ease, ms, spring, tune } from "./tune";

export type Mode = "lempar" | "cetak" | "pantul";
export type Look = "polos" | "grup" | "dock";

const DIVIDER = "after:absolute after:bottom-0 after:left-[62px] after:right-0 after:h-[var(--hairline)] after:bg-[var(--line)] last:after:hidden";
const LOOKS: Record<Look, { root: string; list: string; row: string; dock: string }> = {
  // Flat white, hairline dividers. Apple Store calm.
  polos: { root: "bg-[var(--bg)]", list: "", row: DIVIDER, dock: "border-t-[length:var(--hairline)] border-[var(--line)] bg-[var(--bg)]" },
  // iOS grouped list: the cart is one raised card on a cool grey ground; the dock is a sheet.
  grup: { root: "bg-[var(--grouped)]", list: "rounded-[20px] bg-[var(--surface)] px-1 shadow-[var(--elevation-raised)]", row: DIVIDER, dock: "rounded-t-[24px] bg-[var(--surface)] shadow-[var(--elevation-sheet)]" },
  dock: { root: "bg-[var(--bg)]", list: "", row: DIVIDER, dock: "rounded-t-[24px] bg-[var(--brand)]" },
};

const IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
const HOLD_MS = { lempar: 420, cetak: 620, pantul: 0 };

export default function Kasir({ order, mode, look = "polos" }: { order: Order; mode: Mode; look?: Look }) {
  const L = LOOKS[look];
  const reduce = !!useReducedMotion();
  const [typing, setTyping] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const listRef = useStickToNewest(order.lines.length);
  const { landing, stagger } = useLanding(order, reduce ? 0 : HOLD_MS[mode]);
  useAutoCheckout(order, setCheckout);

  const recent = order.utterances.slice(-2);
  const landingLines = order.lines.filter((l) => landing[l.id]);
  const visibleLines = mode === "cetak" ? order.lines.filter((l) => !landing[l.id]) : order.lines;

  return (
    <div className={`mx-auto flex h-full max-w-[480px] flex-col ${L.root}`}>
      <Header order={order} />
      <LayoutGroup>
        <section ref={listRef} aria-label="Keranjang" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3">
          {order.lines.length === 0 ? (
            <div className="mt-auto px-2 pb-6">
              <p className="text-[20px] font-semibold tracking-[-0.015em]">Keranjang masih kosong</p>
              <p className="mt-1 text-[15px] text-[var(--muted)]">Tap mic, lalu sebut pesananmu seperti ngomong ke pelayan.</p>
            </div>
          ) : (
            <ul className={`mt-auto mb-3 flex flex-col ${L.list}`}>
              <AnimatePresence initial={false}>
                {visibleLines.map((l) => (
                  <Row key={l.id} cls={L.row} line={l} order={order} mode={mode} reduce={reduce} landing={!!landing[l.id]} stagger={stagger[l.id] ?? 0} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          {/* The combo offer is part of the order, so it sits at the end of the cart, not in the dock. */}
          <ComboCard order={order} />
        </section>

        <div className={`px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-4 ${L.dock}`}>

          {/* transcript: the sentence being spoken + the one before it */}
          <div className="relative mb-3 h-[68px] overflow-hidden px-1" aria-live="polite">
            {recent.length === 0 ? (
              <p className="pt-5 text-[15px] text-[var(--faint)]">{order.phase === "listening" ? "Mendengarkan…" : "Contoh: “dua burger keju, kentang large satu”"}</p>
            ) : (
              <div className="flex h-full flex-col justify-end">
                <AnimatePresence initial={false} mode="popLayout">
                  {recent.map((u) => (
                    <Sentence
                      key={u.id}
                      u={u}
                      current={u === recent[recent.length - 1]}
                      reduce={reduce}
                      thumbs={mode === "lempar" ? landingLines.filter((l) => landing[l.id] === u.id) : []}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}

            {mode === "cetak" && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-1.5">
                {landingLines.map((l) => (
                  <motion.div
                    key={l.id}
                    layoutId={`row-${l.id}`}
                    initial={{ opacity: 0, scale: 0.94, y: 10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ ...spring(0.4, 0.25), layout: spring(0.55, tune.bounce) }}
                    className="rounded-[16px] bg-[var(--surface)] px-2 py-2.5 shadow-[0_0_0_1px_var(--line),0_8px_24px_-8px_oklch(0.21_0.02_50/0.22)]"
                  >
                    <RowBody line={l} />
                  </motion.div>
                ))}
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
      </LayoutGroup>

      <CheckoutSheet order={order} open={checkout} onClose={() => setCheckout(false)} />
    </div>
  );
}

/* ---------------- transcript sentence ---------------- */

function Sentence({ u, current, reduce, thumbs }: { u: Utterance; current: boolean; reduce: boolean; thumbs: Line[] }) {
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
        {thumbs.length > 0 && (
          <span className="flex shrink-0 gap-1">
            {thumbs.map((l) => (
              <motion.span
                key={l.id}
                layoutId={`th-${l.id}`}
                className="block"
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...spring(0.35, 0.3), layout: spring(0.6, tune.bounce) }}
              >
                <Thumb itemId={l.itemId} size={28} />
              </motion.span>
            ))}
          </span>
        )}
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

function Row({ cls, line, order, mode, reduce, landing, stagger }: { cls: string; line: Line; order: Order; mode: Mode; reduce: boolean; landing: boolean; stagger: number }) {
  const enter =
    reduce || mode === "cetak"
      ? false
      : mode === "pantul"
        ? { opacity: 0, y: 40, scale: 0.94 }
        : { opacity: 0, y: 10 };
  const enterTransition =
    mode === "pantul" ? { ...spring(0.55, Math.max(tune.bounce, 0.25)), delay: stagger * 0.07 * tune.speed } : { duration: ms(tune.enterMs), ease: ease() };

  const thumb =
    mode === "lempar" && landing ? (
      <span className="size-12 shrink-0" aria-hidden />
    ) : mode === "lempar" && !reduce ? (
      <motion.span layoutId={`th-${line.id}`} className="block shrink-0" transition={{ layout: spring(0.6, tune.bounce) }}>
        <Thumb itemId={line.itemId} />
      </motion.span>
    ) : mode === "pantul" && !reduce ? (
      <motion.span
        className="block shrink-0"
        initial={{ scale: 0.5, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ ...spring(0.5, 0.35), delay: stagger * 0.07 * tune.speed + 0.06 }}
      >
        <Thumb itemId={line.itemId} />
      </motion.span>
    ) : undefined;

  return (
    <motion.li
      layoutId={mode === "cetak" && !reduce ? `row-${line.id}` : undefined}
      layout={reduce ? false : true}
      initial={enter}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97, transition: { duration: ms(150), ease: ease() } }}
      transition={{ ...enterTransition, layout: mode === "cetak" ? spring(0.55, tune.bounce) : { duration: ms(tune.enterMs), ease: IN_OUT } }}
      className={`relative px-2 py-3 ${cls}`}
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

/**
 * Lines that a just-finished sentence added. They are known synchronously in
 * the render they appear (no one-frame flash), held for `hold` ms, then released.
 */
function useLanding(order: Order, hold: number) {
  const seen = useRef(new Set(order.lines.map((l) => l.id)));
  const [held, setHeld] = useState<Record<string, string>>({});
  const source = [...order.utterances].reverse().find((u) => u.state === "done")?.id ?? "";
  const fresh = order.lines.filter((l) => !seen.current.has(l.id) && !l.combo).map((l) => l.id);
  const stagger: Record<string, number> = {};
  fresh.forEach((id, i) => (stagger[id] = i));

  useEffect(() => {
    order.lines.forEach((l) => seen.current.add(l.id));
    if (!fresh.length || !hold) return;
    setHeld((h) => ({ ...h, ...Object.fromEntries(fresh.map((id) => [id, source])) }));
    // Not cleared on the next change: a later sentence must not cancel an earlier landing.
    window.setTimeout(
      () => setHeld((h) => Object.fromEntries(Object.entries(h).filter(([id]) => !fresh.includes(id)))),
      hold * tune.speed,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.lines]);

  const landing: Record<string, string> = { ...held };
  if (hold) fresh.forEach((id) => (landing[id] = source));
  return { landing, stagger };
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
