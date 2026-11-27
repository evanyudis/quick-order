"use client";

// PROTOTYPE HARNESS — /proto/listening. Throwaway; nothing in the app imports it.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./proto.css";
import { useOrder } from "./engine";
import { EASES, tune } from "./tune";
import Kasir from "./kasir";
import type { Order } from "./engine";

const VARIANTS = [{ name: "Polos", C: ({ order }: { order: Order }) => <Kasir order={order} mode="pantul" look="polos" /> }];

export default function Page() {
  const order = useOrder();
  const [current, setCurrent] = useState(0);
  const [mountKey, setMountKey] = useState(0);
  const [ready, setReady] = useState(false);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const highlight = useRef<HTMLSpanElement>(null);

  const setActive = useCallback((i: number) => {
    if (i < 0 || i >= VARIANTS.length) return;
    setCurrent(i);
    setMountKey((k) => k + 1);
    const url = new URL(location.href);
    url.searchParams.set("v", String(i + 1));
    history.replaceState(null, "", url);
  }, []);

  const replay = useCallback(() => setMountKey((k) => k + 1), []);

  useEffect(() => {
    const v = parseInt(new URLSearchParams(location.search).get("v") ?? "1", 10) || 1;
    setCurrent(Math.min(Math.max(v - 1, 0), VARIANTS.length - 1));
    requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
  }, []);

  const moveHighlight = useCallback(() => {
    const el = itemRefs.current[current];
    if (!el || !highlight.current) return;
    highlight.current.style.width = `${el.offsetWidth}px`;
    highlight.current.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [current]);

  useLayoutEffect(moveHighlight, [moveHighlight]);
  useEffect(() => {
    window.addEventListener("resize", moveHighlight);
    return () => window.removeEventListener("resize", moveHighlight);
  }, [moveHighlight]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= VARIANTS.length) setActive(num - 1);
      else if (e.key === "ArrowRight") setActive((current + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") setActive((current - 1 + VARIANTS.length) % VARIANTS.length);
      else if (e.key === "r" || e.key === "R") replay();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, setActive, replay]);

  const { C } = VARIANTS[current];

  return (
    <>
      <main className="h-dvh pt-[64px]">
        <C key={mountKey} order={order} />
      </main>

      {VARIANTS.length > 1 && (
      <nav className="proto-picker" data-position="top" data-ready={ready ? "" : undefined} aria-label="Prototype variants">
        <span ref={highlight} className="proto-picker-highlight" aria-hidden="true" />
        {VARIANTS.map((v, i) => (
          <button
            key={v.name}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            className="proto-picker-item"
            data-active={i === current ? "" : undefined}
            aria-current={i === current ? "true" : undefined}
            onClick={() => setActive(i)}
          >
            {v.name}
          </button>
        ))}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button className="proto-picker-item proto-picker-replay" aria-label="Replay animation (R)" onClick={replay}>
          ↻
        </button>
      </nav>
      )}

      <Controls />
    </>
  );
}

function Controls() {
  const out = useRef<Record<string, HTMLOutputElement | null>>({});
  const [copied, setCopied] = useState(false);
  const show = (k: string, v: string) => {
    const el = out.current[k];
    if (el) el.textContent = v;
  };
  const config = () =>
    `enter: ${tune.enterMs}ms · bounce: ${tune.bounce} · ease: cubic-bezier(${EASES[tune.ease].join(", ")}) · speed: ${tune.speed === 1 ? "1x" : `1/${tune.speed}x`}`;

  return (
    <details className="proto-controls">
      <summary>Tune</summary>
      <label>
        Speed <output ref={(el) => { out.current.speed = el; }}>1x</output>
        <select
          defaultValue="1"
          onChange={(e) => {
            tune.speed = Number(e.target.value);
            show("speed", e.target.selectedOptions[0].text);
          }}
        >
          <option value="1">1x</option>
          <option value="2">0.5x</option>
          <option value="4">0.25x</option>
        </select>
      </label>
      <label>
        Enter / feed <output ref={(el) => { out.current.enter = el; }}>{tune.enterMs}ms</output>
        <input
          type="range" min={120} max={700} step={10} defaultValue={tune.enterMs}
          onInput={(e) => {
            tune.enterMs = Number(e.currentTarget.value);
            show("enter", `${tune.enterMs}ms`);
          }}
        />
      </label>
      <label>
        Spring bounce <output ref={(el) => { out.current.bounce = el; }}>{tune.bounce}</output>
        <input
          type="range" min={0} max={0.4} step={0.05} defaultValue={tune.bounce}
          onInput={(e) => {
            tune.bounce = Number(e.currentTarget.value);
            show("bounce", String(tune.bounce));
          }}
        />
      </label>
      <label>
        Easing
        <select defaultValue={tune.ease} onChange={(e) => (tune.ease = e.target.value as keyof typeof EASES)}>
          {Object.keys(EASES).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <button
        onClick={() => {
          navigator.clipboard?.writeText(config());
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? "Tersalin" : "Copy config"}
      </button>
    </details>
  );
}
