# Kisan Angadi design system

The platform of **Kisan Angadi Farmer Producer Company Limited**. "Angadi" means shop.
Code tokens live in `web/src/app/globals.css` (`@theme`). If this file and the code disagree, fix the code.

## The idea: the shutter goes up

The site is a village shop opening for the day. We borrow from real things: hand-painted signboards,
rolling shutters, gunny-sack stencils, stacked crates and the market rate board. They become a sharp,
flat, modern layout, not a rustic or vintage theme. No paper textures, no distressing, no fake wood.

**Signature moment, used once.** On the first homepage visit, an enamel-green shutter painted with
"Kisan Angadi / ಕಿಸಾನ್ ಅಂಗಡಿ" rolls up in 1.15 s to reveal the produce.
- The real page is in the HTML underneath. The shutter is `aria-hidden`.
- An inline script decides before first paint (`html[data-shutter="play"|"skip"]`). It skips the shutter
  for `prefers-reduced-motion` and on repeat visits (`localStorage["ka:shutter-seen"]`).
- Nothing else on the site animates on its own. Motion only answers an action (open, add, confirm).

## Colour

| Token | Hex | Use |
|---|---|---|
| `enamel` | `#1A532B` | Brand, signboards, large painted areas. Deep paddy-field green |
| `turmeric` | `#F5B700` | Main action. Text on it is **always ink** |
| `leaf` | `#3B7417` | Verified and success **only**. Young-shoot green, kept apart from enamel |
| `chilli` | `#C8281E` | Errors and urgent low stock **only** |
| `limewash` | `#F3F6EC` | Page background |
| `ink` | `#14231A` | Text, rules, shelf planks |
| `ink-soft` | `#475848` | Secondary text on limewash |
| `rule` / `slot` | `#C6D1BD` / `#E2E9D8` | Hairlines, photo slots |

Big flat areas of colour. No gradients, no shadows, no transparency effects.

**Checked contrast pairs (WCAG 2.x)**

| Text on background | Ratio | OK for |
|---|---|---|
| ink on limewash | 14.9 | all |
| limewash/white on enamel | 8.3 / 9.1 | all |
| ink on turmeric | 9.1 | all |
| turmeric on ink | 9.1 | all |
| turmeric on enamel | 5.0 | all (AA) |
| enamel on limewash | 8.3 | all |
| leaf on limewash | 5.2 | all |
| limewash on leaf | 5.2 | all |
| chilli on limewash | 5.1 | all |
| limewash on chilli | 5.1 | all |
| **leaf on turmeric** | 3.2 | **never**: use the filled leaf badge instead |
| **chilli on enamel** | fails | **never** |

## Type

**Anek Latin, Anek Kannada, Anek Devanagari** (Google Fonts, variable `wdth` 75–125 and `wght`).
The width axis is the brand voice:

| Voice | Utility | Settings | Where |
|---|---|---|---|
| Signboard | `.sign` | width 112.5, weight 750, leading 1 | Headlines, wordmark, shutter |
| Signboard light | `.sign-light` | width 112.5, weight 500 | Secondary display, link labels |
| Rate | `.rate` | width 75, weight 700, tabular lining figures | Every price and quantity numeral |
| Stencil | `.stencil` | width 112, weight 700, caps, +0.06em | Crate and sack markings only |
| Body | default | width 100, weight 400–600 | Everything else |

**Scale** (about 1.2, 16 px base): 14, 16, 18, 19, 22, 26, 32, 40, 48, 60, 72 px.
Page headlines use `clamp()` between about 30 and 76 px (tightened Dec 2026: the owner found the larger scale too big).

- Body text at least **16 px**. Farmer screens at least **18 px** (`text-farm`).
- 14 px is allowed only for the "Sample data" tag and legal lines.
- Line length at most about 62 characters (`.measure`).
- **Kannada and Hindi run longer than English** (about 1.3× wider, with taller ascenders and descenders).
  Never fix widths for text. Buttons grow, so never truncate. Kannada leading is at least 1.15.
- Caps only for stencil markings. No small-caps labels above headings.

## Layout rules

- **Shelves, not card grids.** Produce sits on continuous shelves (`<Shelf>`). Each item's width grows
  with its quantity (√kg). A shelf ends in a solid ink plank (12 px).
- **Prices are a rate board.** Large condensed numerals, aligned right in lists, and the unit is always
  shown ("₹38 per kg"). Use `<Rate>`.
- **Corners** are square (`0`) or barely rounded (`2px`). Structure comes from rules and colour blocks,
  never shadows.
- **Each marketing page gets its own composition.** Don't stamp one template across pages.
- Left-aligned text. Centre only single short lines inside a button.
- Content width up to 1440 px (`max-w-[90rem]`), page gutters 16 px on mobile and 32 px from 640 px.
- **Touch targets at least 48 × 48 px.** Visible focus: 3 px turmeric outline (ink on turmeric surfaces).
- Farmer pages must work at **360 px** wide.

## Components (so far)

`Shutter`, `Shelf`, `Rate`, `PhotoSlot`, `Verified`, `SampleTag`, `SearchBox`, `LangSwitch`.

- **PhotoSlot**: wherever a photo will go, a hatched block that names the exact photo needed
  ("Photo: cleaned ragi grain in an open sack"). Never stock photos.
- **Verified**: leaf tick plus "Verified member". On coloured surfaces use the filled version.
- **SampleTag**: any screen with mock farmers or prices shows it.

## Honest content

- Never invent statistics, testimonials, partners, certifications, awards or company details.
- Use visible placeholders: `[CIN]`, `[REGISTERED ADDRESS]`, `[PHONE]`, `[MEMBER COUNT]`.
- All demo farmers and prices are sample data and are labelled that way.
- OTP, payments and document upload are mocked, and the UI says so.

## Writing

Plain verbs, sentence case, active voice. A button says exactly what happens ("Register as a farmer",
"Ask for a bulk quote"), and the same action keeps the same name throughout the flow. Errors say what
went wrong and how to fix it. Empty states tell the reader what to do next.

## Never use

- Gradients (including hard-stop CSS gradients as patterns: use SVG), glass or blur effects, blobs
- Purple
- Emoji as icons
- Three equal feature cards
- A centred hero with two buttons
- A small caps label above every heading
- One coloured or italic word in a headline
- Fade-up on every section, or any motion that isn't the shutter or a response to an action
- Stock photos of smiling farmers; leaf-and-tractor logo clichés
- Drop shadows; pill-shaped everything; one border radius on everything
- The phrases "empowering farmers", "seamless", "farm to fork revolution"
- "·" middle dots joining metadata; "→" appended to links
