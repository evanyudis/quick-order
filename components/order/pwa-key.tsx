"use client";

import { useEffect } from "react";
import { demoKey } from "@/lib/demo-key";

/** Points the manifest at the keyed version, so "Add to Home Screen" captures a start URL that is already unlocked. */
export default function PwaKey() {
  useEffect(() => {
    const key = demoKey();
    if (!key) return;
    document.querySelector('link[rel="manifest"]')?.setAttribute("href", `/manifest.webmanifest?key=${encodeURIComponent(key)}`);
  }, []);
  return null;
}
