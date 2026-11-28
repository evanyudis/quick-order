# Quick Order — agent handoff

Read this first. It is the state of the project and the decisions behind it, so work can continue from any machine without re-deriving anything. Also read `PRODUCT.md` (brand and design principles), `CONTEXT.md` (glossary), `docs/PRD.md` and `docs/adr/`.

## What this is

A mobile-first PWA concept: order food at a table by **saying** a sentence ("dua burger keju, kentang large satu, cola dua yang satu tanpa es"). Each time the customer pauses, the items appear in the cart; a spoken correction ("eh burgernya jadi tiga") changes the cart live; "udah itu aja" opens checkout. Payment is mocked.

- **Owner:** Evan. It is a **portfolio demo**, recorded live from an iPhone (Safari tab) with a second phone as camera. It is not a live service. Bar: reliable for one phone and one take, not hardened for the public.
- **Setting:** dine-in self-order (customer scanned the table QR). Header says "Meja 12". No "Mas…" waiter phrasing in copy.
- **Brand:** "Burger Ngebut", a fictional fast-food chain deliberately red/yellow in the McDonald's mold so the demo feels real. Name, logo and photos are original/stock. **Never add McDonald's names, logos, packaging or photos** (public repo).
- **Repo:** https://github.com/evanyudis/quick-order (public, `main`). Target URL: `quick-order.evanyudis.com`. The user wants Vercel free hosting, no database.

## Status

Done and pushed (`main`):
- PRD, glossary (`CONTEXT.md`), 2 ADRs, `PRODUCT.md`.
- UI finalized through prototyping: **Polos layout + Pantul motion + Rubik + red/yellow**. Prototype scaffolding is deleted; the final screen is `components/order/`.
- 22-item realistic menu (`lib/menu.ts`) with product photos (`public/menu/*.webp`), including numbered bundles **PaHe 1 / PaHe 2 / PaHe Spesial** (category `paket`, `includes` list, priced below à la carte). Named PaHe ("Paket Hemat", a generic term) on purpose: "Paket Panas / PaNas" is a McDonald's Indonesia product name.
- Paid **chicken-piece requests** (Dada +4rb, Paha atas +3rb, Paha bawah +2rb, Sayap +2rb; PaHe 2 doubles them) on Ayam Goreng Krispi, Ayam Goreng Pedas and the PaHe bundles. Modifiers now carry an optional `price` (per unit) and `group` (exclusive: one piece, one ice option; `cleanMods` keeps the last). Cart rows offer a collapsed "Pilih bagian ayam" chip row.
- **Menu sheet** (`components/order/menu-sheet.tsx`): header "Menu" button, bottom sheet with category tabs, no detail pages; + adds the same op as a spoken "satu <item>" (`order.addItem`).
- Full speech-to-cart pipeline: mic → pause detection → WAV → `POST /api/order` (Groq Whisper + Groq LLM) → validated ops → pure reducer → animated cart.
- 39 tests pass (`npm test`). `tsc` and `next build` are clean. `npm run eval` has 28 cases (incl. PaHe numbering and chicken pieces), 93-96% live.

**Not done / next, in order:**
1. **Vercel deploy. DONE.** Project `quick-order` on team `evanyudis-projects`, linked to `evanyudis/quick-order` (`main` auto-deploys to production), domain `quick-order.evanyudis.com`. Env var `GROQ_API_KEY` is set as sensitive (production). Typed input through the real LLM path was verified on the live domain from an iPhone. Demo URL: `https://quick-order.evanyudis.com/`. **`DEMO_KEY` was removed** (Nov 2026): an installed iOS PWA has its own storage and launches at `start_url`, so the key never reached it and the app opened locked. The endpoint is now protected by a same-origin check plus a per-IP limit (`lib/guard.ts`); a leftover `DEMO_KEY` env var in Vercel is unused.
2. **Live verification with a real Groq key. DONE for the LLM step.** `npm run eval` scores 92-96% (22-23/24) on `openai/gpt-oss-20b` with `reasoning_effort: medium` (default, override with `GROQ_REASONING`). `low` loops and duplicates ops (~70%), `high` is worse (~79%). Only `gpt-oss-20b` and `whisper-large-v3` are enabled on the user's Groq org. The occasional Groq 400 "Failed to validate JSON" was not random: reasoning tokens count against `max_tokens`, and at 600 a harder sentence spent the whole budget thinking and emitted no JSON. Fixed with `max_tokens: 1500`, `strict: true` structured output (every op key required, unused ones null), and a prompt rule to match names loosely (the model was rejecting "sundae cokelat" against alias "sundae coklat" and deliberating for 1000+ tokens). A single retry stays as insurance. Eval after the fix: 96% and 100%, zero 400s. Whisper has still not been run on real audio. In the sandbox run eval with `NODE_USE_ENV_PROXY=1`.
3. **Real-microphone testing on an iPhone. Mic permission prompt verified; speaking not yet tested (Whisper, VAD, latency).** The recorder (`AudioWorklet` + pause detector) is unit-tested only on synthetic audio. Mic needs HTTPS, so test on the Vercel URL, in a **Safari tab** (not standalone PWA). Check: permission prompt, first syllable not clipped, latency from pause to item (target p50 < 1.5 s), full demo under 20 s.
4. Tune VAD thresholds (`lib/vad.ts` `DEFAULT_VAD`, noise floor logic) from real recordings.
5. Optional polish: sentence coalescing (several sentences → one LLM call; currently sequential), DESIGN.md (`/impeccable document`) once tokens are final, uniform AI-generated photos (`docs/photo-brief.md`), a real egg in the PaHe Spesial photo.

## Environment

```bash
npm install
cp .env.example .env.local     # GROQ_API_KEY (free: console.groq.com/keys)
npm run dev                    # http://localhost:3000
npm test                       # 39 tests, no key needed
npm run eval                   # live LLM accuracy, needs key
```

Env vars: `GROQ_API_KEY` (required for voice; server-only, so clones and forks never get it), `VOICE_DISABLED=1` (emergency off switch, typed orders fall back to the keyword parser), optional `GROQ_STT_MODEL` (default `whisper-large-v3`), `GROQ_LLM_MODEL` (default `openai/gpt-oss-20b`). **Never commit secrets or paste them in chat.**

URL modes: `/` real mic · `/?demo` scripted mic, no Groq needed. When voice is unavailable (no key, rate limited, quota, network), typed sentences fall back to a keyword parser so the screen still works.

## Architecture

```
components/order/recorder.ts   AudioWorklet PCM capture → lib/vad.ts → lib/audio.ts encodeWav (16 kHz mono)
components/order/use-order.ts  state hook: queue sentences sequentially, POST /api/order, apply ops, undo, combo, errors
app/api/order/route.ts         guard (lib/guard.ts: same-origin + 30 req/10 min per IP, size limits) → lib/groq.ts → lib/ops.ts validate
lib/cart.ts                    Line/Op types, applyOps reducer (pure), findCombo, totals
lib/ops.ts                     validateOps: LLM output is untrusted; invented items/lines are dropped
lib/interpreter.ts             system prompt (≤~1.2K tokens), JSON schema, Whisper prompt, hallucination blocklist
lib/offline-parser.ts          keyword parser → same Ops; used for ?demo and typed text without a key
lib/menu.ts                    the whole menu, aliases, sizes, modifiers, combos, prices
components/order/order-screen.tsx + parts.tsx   the UI
lib/motion.ts                  frozen animation tokens
```

Rules that matter:
- The LLM only **proposes ops**. Prices, combos, cart state are deterministic TypeScript. Do not move logic into the prompt.
- `validateOps` is the safety boundary. Keep it strict; every new Op field must be validated there.
- Whisper is batch, so "live" means per **utterance** (pause ≈ 700 ms), not per word. Transcript shows only the current + previous sentence by design.
- STT audio is **WAV via AudioWorklet**, not MediaRecorder (iOS clips the first syllable on restart and containers differ).
- Groq free tier: ~20 RPM whisper, ~30 RPM / 8K TPM LLM (base limits; verify in console). Keep the prompt small. Leave ~1 min between demo retakes.
- Tests import with the `@/` alias via `tsx`; run them with `npm test`, not bare `node --test`.

## Design decisions (do not relitigate without the user)

- **Layout "Polos"**: flat white, hairline row dividers (0.5px on retina), cart on top, one dock at the bottom (transcript, total, Pay, mic). Combo offer sits at the end of the cart, not in the dock.
- **Motion "Pantul"**: rows spring in from below, staggered per sentence (0.07 s), photo pops with a slight rotation, changed rows flash a soft highlight, qty rolls and shows a "+1/−1" badge. All motion has a `prefers-reduced-motion` path. Values frozen in `lib/motion.ts` (enter 260 ms, bounce 0.15, ease `cubic-bezier(0.23,1,0.32,1)`).
- **Color**: ketchup red `--brand` for action, mustard `--yellow` only as a fill under dark ink (never yellow text on white). White background, neutrals tinted slightly toward the red. No cream/pastel, no gradients, no glass, no neon.
- **Font**: Rubik (user chose it over Barlow and Schibsted Grotesk).
- **Ambiguity**: an item still enters the cart with a default and a "pilih jenis/pilih ukuran" note plus inline chips (S/M/L or burger names). Sized item with no size defaults to M.
- **Combos** are offered, never auto-applied (`findCombo`, deterministic).
- **Checkout** is mocked (QRIS / E-wallet / Di kasir), labeled "Demo". "udah itu aja" auto-opens the summary unless a line still needs an answer.
- **Menu realism**: real Indonesian fast-food price levels (checked against 2026 promo/menu reports), original item names.

## Photos

`public/menu/<id>.webp`, 800×800, from Pexels, cut out with `rembg` onto a light neutral (#F4F3F1) with a soft shadow. Sources in `public/menu/CREDITS.md`. Known weak spots: Burger Keju still shows a skewer, Kopi Susu includes a kettle, Ayam Pedas doesn't look spicy, Air Mineral is a glass of ice water, Pie Apel is a whole pie. The cutout script is not in the repo (it lived in a scratch dir); the recipe is: download 1200 px crop from `images.pexels.com/photos/<id>/pexels-photo-<id>.jpeg`, `rembg` (u2net), scale to fit 80% of an 800 px canvas, composite on #F4F3F1 with a blurred ellipse shadow, save WebP q84. Do not use McDonald's-branded stock.

## Working with the user (Evan)

- Talks casual Indonesian mixed with English; reply in the same register, **concise**, lead with the result, state what is untested.
- Wants decisions that are genuinely theirs asked once, with a recommendation; otherwise just do it.
- Cares about taste: reviews screenshots closely and rejects "AI slop" (cream, pastel gradients, emoji icons, glow, template layouts). Use the emil-*/antislop skills when touching UI. Verify UI in a browser at iPhone width before reporting it done.
- Outward-facing actions (push, deploy, DNS, paid APIs) need their go-ahead; they have approved pushing to `main` of this repo.
- **Accounts:** GitHub must be `evanyudis` (`gh auth switch -u evanyudis`; `lombuddy-dev` is a different account). A stray repo `lombuddy-dev/quick-order` was created by mistake and still needs deleting (needs `delete_repo` scope on that account; the user can delete it in GitHub settings).
- Commits: small, imperative subject, include the Co-Authored-By trailer the harness specifies.

## Known gaps vs the PRD (`docs/PRD.md`)

The PRD was trimmed to demo scope. Differences from what shipped: no service worker or offline mode, no provider adapters, rate limiting is in-memory per serverless instance (best effort), access control is a same-origin check instead of a passcode, sequential LLM calls instead of coalescing, the menu sheet has no item detail pages, Rubik instead of the originally proposed system fonts, keyword-parser fallback exists (not in the PRD). `docs/PRD.md` still describes the original intent; trust this file and the code where they differ.
