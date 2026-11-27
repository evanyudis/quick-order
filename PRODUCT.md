# Product

## Register

product

## Users

Dine-in customers sitting at a table in a small restaurant or UMKM eatery who already know what they want. They scan the table QR, open the web app on their own phone, and order by saying (or typing) one conversational sentence, the way they would talk to a waiter. Most use Indonesian mixed with English menu words. They are hungry and mid-conversation with friends, so attention is short and one-handed.

A second audience is people watching the portfolio demo video: they need to read, in a few seconds and without narration, that speaking produced the cart.

## Product Purpose

Quick Order turns a spoken or typed order into a cart that updates live after every pause: say items, pause, they appear; say a correction, the cart changes. It replaces browse-and-tap vendor ordering (ESB-style) for people who don't need to browse. Success is a complete, correct order and payment in under 20 seconds, with no menu scrolling. It is an open-source concept demo, not a live service.

## Brand Personality

Tidy, calm, familiar. The restaurant (fictional "Burger Ngebut") deliberately reads like a real fast-food chain in the McDonald's mold (red and yellow, food-first) so the demo feels like a real example, while the layout stays restrained: generous space, one loud thing per screen, product photos do the selling. Name, logo and photos stay original. Familiar where it matters (the cart reads like GoFood/GrabFood: photo, name, price, qty stepper) and calm like Apple Store / Wallet (clear hierarchy, quiet surfaces, motion that confirms state). Voice is casual Indonesian, short and plain.

## Anti-references

- The AI cream/pastel look: warm off-white backgrounds, terracotta accents, everything soft with no point of view.
- Busy marketplace UI: promo banners, badges, many colors competing (Tokopedia/Shopee home style).
- Dark neon "AI startup" styling: glowing borders, dark-by-default for vibes.
- Generic vendor ordering forms (ESB): grey, rigid, form-filling.

## Design Principles

1. **The cart is the proof.** Every spoken sentence must visibly change the cart within a beat; the cart is the main surface, the transcript supports it.
2. **Familiar over clever.** Use the cart conventions Indonesian users already know; spend novelty only on the speak-to-cart moment.
3. **One loud thing per screen.** The mic while ordering, Pay when done. Everything else recedes.
4. **Motion confirms, never decorates.** Animation answers "what just changed?" and stops.
5. **Honest demo.** No fake payment, no invented social proof; demo states are labeled.

## Accessibility & Inclusion

WCAG 2.2 AA: body text ≥ 4.5:1, 44×44px touch targets, every icon button labeled, visible focus. All motion has a `prefers-reduced-motion` path. Review states use text plus color, never color alone. Inputs at 16px so iOS doesn't zoom.
