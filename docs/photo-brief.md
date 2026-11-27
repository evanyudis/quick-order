# Product photo brief

> Status: shipped with Pexels stock photos, cut out onto one light background (see `public/menu/CREDITS.md`). This brief stays as the spec for replacing them with a uniform AI-generated set later.

19 photos, one per menu item. They render as 48px squares in the cart and larger in the menu sheet, so they must read at thumbnail size.

## Files

- Path: `public/menu/<id>.webp`, square, 800x800, WebP at quality ~82.
- The app falls back to a neutral tile while a file is missing.

## Shared style (put this at the start of every prompt)

> Professional food photography, single item centered, shot at a 3/4 angle (about 35 degrees above the plate), plain light warm-grey seamless background (#EFEDEB), soft diffused daylight from the upper left, gentle natural shadow beneath, 85mm lens, shallow depth of field, shallow crop with the item filling about 75% of the frame, realistic appetizing texture, no text, no logos, no branded packaging, no hands, no props.

Keep it consistent across the set: same background, same light direction, same distance. Generate all of them in one session with the same model.

Do not use any McDonald's names, logos, packaging, boxes or the golden arches. Plain unbranded wrapper or no wrapper only.

## Items

| id | Subject |
|---|---|
| `burger-keju` | Cheeseburger: sesame bun, one beef patty, melted cheese slice, pickles, ketchup |
| `double-burger-keju` | Double cheeseburger: two patties, two cheese slices, taller |
| `burger-ayam` | Crispy fried chicken burger with lettuce and mayo |
| `burger-ikan` | Fish fillet burger, breaded square fish, tartar sauce, half cheese slice |
| `burger-rendang` | Burger with shredded beef rendang, dark brown spiced sauce, shallots, cucumber |
| `ngebut-spesial` | Signature triple-decker burger with three bun layers, two patties, special sauce, lettuce |
| `ayam-goreng` | One crispy fried chicken drumstick piece, golden breading |
| `ayam-pedas` | One crispy fried chicken thigh piece with red chili coating |
| `nugget` | Six golden chicken nuggets, one dipping sauce cup |
| `nasi` | A small bowl of steamed white rice |
| `kentang` | Medium portion of golden french fries in a plain red paper sleeve |
| `cola` | Cold cola in a clear plastic cup with ice and a straw, no label |
| `es-teh` | Sweet iced tea in a clear plastic cup, amber color, ice |
| `jeruk` | Orange juice in a clear plastic cup with ice |
| `kopi-susu` | Iced milk coffee in a clear plastic cup, two-tone brown and cream |
| `air` | Unbranded bottle of mineral water, plain blue cap, no label |
| `cone` | Vanilla soft-serve ice cream cone |
| `sundae` | Vanilla soft-serve sundae in a clear cup with chocolate sauce |
| `pie` | One baked apple pie in a plain paper sleeve, golden lattice crust |
