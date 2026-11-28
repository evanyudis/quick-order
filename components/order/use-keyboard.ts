"use client";

// Keeps the app inside the visible area when the software keyboard opens, and gives the dock a `lift`
// (px) that follows the keyboard.
//
// iOS Safari ignores `interactive-widget` and does not shrink the layout viewport or 100dvh: the keyboard only
// shrinks the *visual* viewport, and iOS pans the page to show the caret. So the shell stays full height, the pan
// is cancelled with a counter-translate (`--vvtop`), and the dock is lifted with a transform instead.
//
// `visualViewport` reports the keyboard height once, and not reliably at the start of its animation. So opening
// pre-lifts the dock by the last keyboard height we measured (a good guess for a given phone) on a curve close to
// the system one, then settles to the real height when it arrives.

import { useCallback, useEffect, useRef } from "react";
import { animate, useMotionValue, type Transition } from "motion/react";

const CURVE: [number, number, number, number] = [0.32, 0.72, 0, 1];
const SETTLE = { type: "spring" as const, stiffness: 500, damping: 40 };
const NEST = 10; // the lift stops this short, so the composer nestles closer to the keyboard than the resting dock padding would put it
const MIN_KEYBOARD = 80; // below this it is a hardware keyboard's shortcut bar, not a keyboard

const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const memoryKey = () => `qo-kb:${Math.round(window.screen.height)}`;

function remembered() {
  try {
    const v = Number(window.localStorage.getItem(memoryKey()));
    return v > 200 ? v : 0;
  } catch {
    return 0;
  }
}

function remember(v: number) {
  try {
    window.localStorage.setItem(memoryKey(), String(v));
  } catch {
    /* storage can be blocked; the default guess still works */
  }
}

export function useKeyboard() {
  const lift = useMotionValue(0);
  const s = useRef({
    open: false,
    sawKeyboard: false,
    ignoreUntil: 0,
    safe: 0,
    target: 0,
    run: null as { stop: () => void } | null,
    timer: 0,
  });

  const to = useCallback(
    (target: number, transition: Transition) => {
      s.current.run?.stop();
      s.current.target = target;
      s.current.run = animate(lift, target, transition);
    },
    [lift],
  );

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const st = s.current;

    // env(safe-area-inset-bottom) is only readable through a computed style.
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;bottom:0;height:0;visibility:hidden;padding-bottom:env(safe-area-inset-bottom)";
    document.body.appendChild(probe);
    st.safe = parseFloat(getComputedStyle(probe).paddingBottom) || 0;
    probe.remove();

    const measure = () => {
      const kb = Math.round(window.innerHeight - vv.height - vv.offsetTop);
      return kb > MIN_KEYBOARD ? kb : 0;
    };

    const sync = () => {
      const kb = measure();
      const typing = document.activeElement instanceof HTMLInputElement;
      // iOS 26 sometimes leaves offsetTop non-zero after the keyboard closes (WebKit bug 297779): trust it only while typing.
      document.documentElement.style.setProperty("--vvtop", `${typing || kb ? vv.offsetTop : 0}px`);
      if (window.scrollY) window.scrollTo(0, 0);

      const now = performance.now();
      if (kb) {
        st.sawKeyboard = true;
        remember(kb);
        if (now < st.ignoreUntil) return;
        const target = Math.max(0, kb - st.safe - NEST);
        if (Math.abs(target - st.target) > 3) to(target, SETTLE);
      } else if ((st.sawKeyboard || !st.open) && st.target !== 0 && now >= st.ignoreUntil) {
        st.sawKeyboard = false;
        to(0, { duration: 0.35, ease: CURVE });
      }
    };

    // After the keyboard closes, iOS can leave the page nudged: put it back once the animation is over.
    const afterBlur = () => window.setTimeout(() => (window.scrollTo(0, 0), sync()), 300);

    // The page itself must never scroll or rubber-band. Only the cart list (and inputs) may handle touch moves.
    const guard = (e: TouchEvent) => {
      if (e.touches.length > 1) return;
      if (e.target instanceof Element && e.target.closest("[data-scroll], input, textarea")) return;
      e.preventDefault();
    };

    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("focusout", afterBlur);
    document.addEventListener("touchmove", guard, { passive: false });
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("focusout", afterBlur);
      document.removeEventListener("touchmove", guard);
      window.clearTimeout(st.timer);
      st.run?.stop();
    };
  }, [to]);

  /** Call from the tap that opens the composer. */
  const open = useCallback(() => {
    const st = s.current;
    st.open = true;
    st.sawKeyboard = false;
    st.ignoreUntil = 0;
    window.clearTimeout(st.timer);
    if (!isIOS()) return; // Chrome on Android resizes the layout viewport itself
    const guess = remembered() || Math.round(Math.min(window.innerHeight * 0.4, 346));
    to(Math.max(0, guess - st.safe - NEST), { duration: 0.4, ease: CURVE });
    // No keyboard showed up (hardware keyboard, simulator): drop the lift instead of leaving a gap.
    st.timer = window.setTimeout(() => {
      if (st.open && !st.sawKeyboard) to(0, { duration: 0.25, ease: CURVE });
    }, 700);
  }, [to]);

  /** Call when the composer closes. Late resize events are ignored so they cannot reverse the collapse. */
  const close = useCallback(() => {
    const st = s.current;
    st.open = false;
    st.ignoreUntil = performance.now() + 500;
    window.clearTimeout(st.timer);
    to(0, { duration: 0.35, ease: CURVE });
  }, [to]);

  return { lift, open, close };
}
