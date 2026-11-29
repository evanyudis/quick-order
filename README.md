<div align="center">

# Quick Order

**Order food at your table by saying it.**

Scan the table, talk like you would at a drive-thru, and the cart fills in each time you pause.

[Case study](https://evanyudis.com/playground/quick-order) · [How it works](#how-it-works) · [Run it](#run-it) · [For agents](#for-agents)

<img src="docs/images/hero.jpg" alt="Quick Order running on an iPhone, the cart filled from one spoken sentence" width="720" />

</div>

> [!NOTE]
> A portfolio concept, not a live service. **Burger Ngebut** is a made-up chain and payment is a mock. The voice pipeline is real.

## What it does

| 1. Tap the mic | 2. Talk, pause, the cart fills | 3. "udah itu aja" opens checkout |
|:---:|:---:|:---:|
| <img src="docs/images/empty.png" alt="Empty cart with example sentences" width="240" /> | <img src="docs/images/cart.png" alt="Cart filled from speech, with size chips on items that need an answer" width="240" /> | <img src="docs/images/checkout.png" alt="Checkout sheet with QRIS, e-wallet and cashier options" width="240" /> |

Say a whole order in everyday Indonesian:

```text
"dua burger keju, kentang large satu, cola dua yang satu tanpa es"   → 4 lines land in the cart
"eh burgernya jadi tiga"                                             → the same line changes to 3
"udah itu aja"                                                       → checkout opens
```

Typing the same sentence works too. Items that need an answer (a size, a burger type, a chicken piece) still land, with chips to pick from.

## How it works

```mermaid
flowchart LR
    A["🎙️ Mic<br/>AudioWorklet"] --> B["Pause detector<br/>700 ms of quiet"]
    B --> C["WAV 16 kHz"]
    C --> D["POST /api/order"]
    D --> E["Groq Whisper<br/>speech → text"]
    E --> F["Groq gpt-oss-20b<br/>text + cart → ops"]
    F --> G["validateOps<br/>menu and cart are the truth"]
    G --> H["applyOps<br/>pure reducer"]
    H --> I["🛒 Cart animates in"]
```

**The model proposes, the code decides.** The LLM only returns operations (`add`, `update`, `remove`, `clear`, `checkout`). `lib/ops.ts` drops anything the menu or the current cart cannot back up, so it cannot invent an item. Prices, combos and totals are plain TypeScript, so the same sentence always costs the same.

**Live means per sentence.** Whisper transcribes whole clips, so a sentence closes after about 0.7 s of quiet. While the server works, a placeholder row holds the spot where the items will land.

**Corrections edit, not add.** The model sees the cart as line ids, so "jadi tiga" becomes `{ type: "update", lineId, qty: 3 }` on the existing line.

## Project map

| Path | What lives there |
|---|---|
| `lib/menu.ts` | The whole menu: items, aliases, sizes, modifiers, combos, prices |
| `lib/cart.ts` | `Line` and `Op` types, the `applyOps` reducer, combos, totals |
| `lib/ops.ts` | `validateOps`, the safety boundary for model output |
| `lib/interpreter.ts` | System prompt, JSON schema, Whisper prompt |
| `lib/vad.ts` · `lib/audio.ts` | Pause detection and WAV encoding |
| `lib/offline-parser.ts` | Keyword parser for typed text when voice is off |
| `lib/guard.ts` | Same-origin check and per-IP rate limit |
| `app/api/order/route.ts` | The one server route |
| `components/order/` | The screen, the recorder, the state hook, the sheets |

## Run it

```bash
npm install
cp .env.example .env.local   # add GROQ_API_KEY (free at console.groq.com/keys)
npm run dev                  # http://localhost:3000
```

| URL | What it does |
|---|---|
| `/` | The app with the real microphone |
| `/?demo` | A scripted microphone, no key needed |

Without a key the app still works: typed sentences fall back to a keyword parser. The mic needs HTTPS or localhost, so test a real phone on a deployed URL or a tunnel.

## Deploy

Vercel, no database. Set `GROQ_API_KEY` as a server-only environment variable, so clones and forks need their own key.

`/api/order` answers only the app's own pages (same-origin), allows 30 sentences per client per 10 minutes, and rejects audio over 1 MB and text over 500 characters. Set `VOICE_DISABLED=1` to switch voice off without a code change.

| Variable | Required | Default |
|---|---|---|
| `GROQ_API_KEY` | for voice | none |
| `GROQ_STT_MODEL` | no | `whisper-large-v3` |
| `GROQ_LLM_MODEL` | no | `openai/gpt-oss-20b` |
| `GROQ_REASONING` | no | `medium` |
| `VOICE_DISABLED` | no | off |

## Tests

```bash
npm test        # reducer, op validation, VAD, WAV, the route with a stubbed Groq. No key needed.
npm run eval    # spoken-style sentences against the live LLM. Needs a key.
```

## For agents

Start with [`CLAUDE.md`](CLAUDE.md): the project state, the decisions behind it and what not to relitigate. Then:

- [`PRODUCT.md`](PRODUCT.md) for brand and design principles
- [`CONTEXT.md`](CONTEXT.md) for the glossary
- [`docs/adr/`](docs/adr) for the two architecture decisions
- [`docs/PRD.md`](docs/PRD.md) for the original intent (trust `CLAUDE.md` and the code where they differ)

Rules that matter: keep logic out of the prompt, validate every new `Op` field in `validateOps`, and never add real fast-food brand names, logos or photos.

## Credits

Menu photos are Pexels stock photos cut out onto one light background, listed in [`public/menu/CREDITS.md`](public/menu/CREDITS.md). Type is [Rubik](https://fonts.google.com/specimen/Rubik). Built by [evanyudis](https://evanyudis.com).
