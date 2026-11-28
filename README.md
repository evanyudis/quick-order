# Quick Order

Order like you would at a drive-thru. Say "dua burger keju, kentang large satu, cola dua yang satu tanpa es", pause, and the items land in the cart. Say "eh burgernya jadi tiga" and the cart changes. Say "udah itu aja" and you are at checkout.

A mobile-first PWA concept for small restaurants and eateries. It is a portfolio demo, not a live service: payment is mocked and the restaurant ("Burger Ngebut") is fictional.

## How it works

```
mic ──► VAD (pause = end of sentence) ──► WAV 16 kHz ──► POST /api/order
                                                           │ Groq Whisper (speech → text)
                                                           │ Groq LLM (text + cart → ops)
                                                           ▼
                                          validateOps (menu + cart are the only truth)
                                                           ▼
                                       applyOps (pure reducer) ──► cart animates in
```

- The LLM only proposes ops (`add`, `update`, `remove`, `clear`, `checkout`). `lib/ops.ts` throws away anything the menu or the current cart cannot back up, so the model cannot invent an item.
- Prices, combos and the cart live in plain TypeScript (`lib/cart.ts`), not in the model.
- The whole menu is one file: `lib/menu.ts`.

## Run it

```bash
npm install
cp .env.example .env.local   # add GROQ_API_KEY (free at console.groq.com/keys)
npm run dev
```

Open it on a phone on the same Wi-Fi (`http://<your-ip>:3000`). Microphone access needs HTTPS or localhost, so for a real phone use a deployed URL or a tunnel.

Without a key the app still works: typed sentences use a small keyword parser, and `?demo` plays a scripted order.

| URL | What it does |
|---|---|
| `/` | The app, real microphone |
| `/?demo` | Scripted microphone, no key needed |

## Deploy

Vercel, no database. Set `GROQ_API_KEY` as an environment variable; it never leaves the server, so clones and forks need their own. On the deployed domain, `/api/order` only answers the app's own pages (same-origin check), allows 30 sentences per client per 10 minutes, and rejects audio over 1 MB and text over 500 characters. Set `VOICE_DISABLED=1` to switch voice off without a redeploy of code.

## Tests

```bash
npm test        # cart reducer, op validation, VAD, WAV, route with a stubbed Groq
npm run eval    # 24 spoken-style sentences against the live LLM, target 90%
```

## Photos

Menu photos are Pexels stock photos cut out onto one light background. Sources are listed in `public/menu/CREDITS.md`. There is no McDonald's name, logo or packaging anywhere in the project.
