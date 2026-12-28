---
name: Sirvo Dine-In System
source: https://stitch.withgoogle.com/projects/12154211310383777816
colors:
  surface: '#fcf9f8'
  surface-dim: '#dcd9d9'
  surface-bright: '#fcf9f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f3f2'
  surface-container: '#f0eded'
  surface-container-high: '#eae7e7'
  surface-container-highest: '#e4e2e1'
  on-surface: '#1b1c1c'
  on-surface-variant: '#5b403c'
  inverse-surface: '#303030'
  inverse-on-surface: '#f3f0f0'
  outline: '#8f706b'
  outline-variant: '#e3beb8'
  surface-tint: '#b52515'
  primary: '#b22212'
  on-primary: '#ffffff'
  primary-container: '#d53c29'
  on-primary-container: '#fffbff'
  inverse-primary: '#ffb4a7'
  secondary: '#7e5700'
  on-secondary: '#ffffff'
  secondary-container: '#fdbb3e'
  on-secondary-container: '#6e4c00'
  tertiary: '#186a22'
  on-tertiary: '#ffffff'
  tertiary-container: '#358438'
  on-tertiary-container: '#f7fff1'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdad4'
  primary-fixed-dim: '#ffb4a7'
  on-primary-fixed: '#400100'
  on-primary-fixed-variant: '#920700'
  secondary-fixed: '#ffdeac'
  secondary-fixed-dim: '#fdbb3e'
  on-secondary-fixed: '#281900'
  on-secondary-fixed-variant: '#5f4100'
  tertiary-fixed: '#a3f69c'
  tertiary-fixed-dim: '#88d982'
  on-tertiary-fixed: '#002204'
  on-tertiary-fixed-variant: '#005312'
  background: '#fcf9f8'
  on-background: '#1b1c1c'
  surface-variant: '#e4e2e1'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 30px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.04em
  price-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: -0.01em
  price-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '700'
    lineHeight: 18px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-sm: 0.75rem
  margin: 1rem
  margin-lg: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style

The design system is crafted specifically for high-turnover dine-in table environments in Bolivia where customers access digital menus and ordering mechanisms instantly via QR codes or NFC taps. The context demands zero friction: no mandatory account creation, zero app store downloads, and ultra-fast initial page loads on varying mobile data speeds (3G/4G).

The emotional tone balances culinary warmth with immediate utility—inviting, dependable, appetizing, and unencumbered. The visual aesthetic relies on a refined, lightweight, and modern flat approach with warm undertones:
- **Culinary Hospitality:** Rich tomato reds and warm toasted creams substitute cold software neutrals, reinforcing the physical restaurant ambiance.
- **Low-Data Performance:** Elimination of bloated decorative graphics, heavy blurs, and deep multi-stop box shadows in favor of crisp structural borders, lightweight SVG iconography, and CSS-driven micro-interactions.
- **Zero Friction & Ergonomics:** High touch affordances configured for single-handed mobile usage (390×844 base canvas viewport), keeping active confirmation zones within thumb reach at the bottom screen anchor.

## Colors

The palette establishes an immediate appetite appeal while preserving high accessibility (WCAG AA/AAA) under varied dining light levels—from bright patio lunches to dim candlelit bistros.

### Palette Breakdown
- **Primary (`#D93F2B` - Tomato Red):** The energetic driver of conversion. Reserved strictly for primary transactional CTAs ("Pedir", "Agregar al pedido", "Confirmar"), table call triggers, and active category tab indicators. Interactive hover/press transitions down to `#B83220`.
- **Secondary / Accent (`#F2B134` - Warm Gold):** Directs visual attention toward culinary highlights: dish recommendations, badges ("Sugerencia del chef", "Promo"), star ratings, and non-blocking alerts.
- **Tertiary / Success (`#2E7D32` - Fresh Emerald):** Conveys freshness, dietary certifications (vegan, gluten-free), order dispatch confirmations, and successful service requests.
- **Canvas & Surface Tones:**
  - Base Background: Warm Off-White (`#FFF8F0`) establishes a welcoming, physical menu tactile paper feel.
  - Surface Containers: Pure White (`#FFFFFF`) or Warm Cream (`#FFFDF9`) to visually isolate menu items, sheets, and option selectors.
  - Borders: Toasted Cream (`#EADCCF`) replaces generic cold grey rules.
- **Text & Content Hierarchy:**
  - High Contrast / Primary: Deep Charcoal (`#2B2B2B`) ensures legibility on outdoor sunlit screens.
  - Secondary Text: Warm Umber (`#6B6560`) for dish descriptions, weights, and table subheadings.
  - Muted / Disabled: Soft Dust (`#9E9892`) for input placeholders, borders, and passive dividers.

## Typography

The type structure utilizes a single, highly optimized variable sans-serif font stack headed by **Inter** alongside native platform fallbacks (`-apple-system`, `BlinkMacSystemFont`, `sans-serif`) to ensure instant rendering with zero network layout shift.

### Hierarchy & Style Rules
- **Headline Roles:** Employed for venue titles, table confirmations ("Mesa 12"), menu section categories, and bottom-sheet titles. Tight negative tracking gives punch and clarity without dominating screen height.
- **Price Treatment:** Prices always use dedicated `price-*` weights (Inter SemiBold/Bold) to stand out clearly from ingredients and product names.
- **Localization & Copy Guidelines:**
  - Tone & Grammatical Mood: Neutral Latin American Spanish oriented to Bolivia. Use standard imperative and tuteo ("Pide", "Agrega", "Elige", "Ver pedido", "Llamar al mozo"). Strictly prohibit River Plate voseo ("pedí", "agregá").
  - Price & Currency Display: Bolivianos prefix "Bs" followed by an explicit space and comma-delimited decimals (e.g., `Bs 25,50`, `Bs 40,00`). Never use period decimal separators or omit cents in transactional summaries.

## Layout & Spacing

The layout model is mobile-first, engineered strictly around the standard 390×844 pt mobile viewport. Content is arranged via a fluid single-column stack on smartphones with responsive horizontal margins, expanding safely to multi-column cards on tablet surfaces.

### Layout Principles
- **Touch-First Bounds:** All primary interactive elements maintain a strict minimum bounding box of 48×48 px to allow easy tapping during meals.
- **Sticky Viewport Structures:**
  - **Header Bar (Top):** Fixed 56px height containing the venue identity, active table badge (`Mesa 4`), and waiter summons button.
  - **Category Rail:** Horizontally scrollable 44px pill navigation anchored below the header.
  - **Order Tray Anchor (Bottom):** Fixed floating surface housing the real-time order subtotal and the "Ver pedido" CTA, elevated 12px above the viewport safe area (`env(safe-area-inset-bottom)`).
- **Responsive Adaptations:**
  - **Mobile (<640px):** Single-column layout. Margin set to `1rem` (16px), item gutters set to `0.75rem` (12px).
  - **Tablet (640px - 1024px):** 2-column dish card layout with centered max-width container (720px) to prevent overextended scan paths.

## Elevation & Depth

To preserve ultra-fast paint cycles and conserve mobile battery and data overhead, depth is achieved primarily through warm surface contrasts and subtle 1px border definitions rather than heavy composite shadow stacks.

### Elevation Hierarchy
- **Level 0 (Base Canvas):** Background tone `#FFF8F0`. Non-elevated, grounding all sections.
- **Level 1 (Cards, Product Tiles & Inputs):** Surface `#FFFFFF` or `#FFFDF9` framed by a 1px solid border in `#EADCCF`. For cards with images, a soft ambient shadow may be applied: `0 2px 8px rgba(43, 43, 43, 0.04)`.
- **Level 2 (Sticky Headers & Navigation Rails):** Backed by surface `#FFFFFF` with a bottom hairline border `1px solid #EADCCF` and a delicate drop shadow: `0 2px 6px rgba(43, 43, 43, 0.05)`.
- **Level 3 (Floating Order Bar & Modal Sheets):** Floating CTA bars and bottom-sheet customization drawers use `0 -4px 16px rgba(43, 43, 43, 0.08)` coupled with an explicit border `1px solid #EADCCF` to cleanly separate overlay interaction layers from background menu scroll.

## Shapes

The design uses a friendly, ergonomic roundedness structure (`roundedness: 2`, with baseline radius at 8px, cards/modals at 16px, and fully rounded pills for interactive states). The curved corners soften the visual space, making the mobile catalog feel tactile and welcoming.

### Shape Scale Rules
- **Pills / Fully Rounded (`rounded-full` / 9999px):** Category tabs, status chips ("Mesa 4", "Picante"), quantity steppers (`+` / `-`), and compact action buttons.
- **Rounded 2XL (`16px` / `1rem`):** Product summary cards, bottom action sheets, notification toasts, and full-width checkout buttons.
- **Rounded MD (`8px` / `0.5rem`):** Dish thumbnail containers, input text fields, radio/checkbox option rows, and dietary indicator tags.

## Components

### 1. Buttons
- **Primary CTA:** Background `#D93F2B`, text `#FFFFFF`, font weight 600. Height 52px (minimum 48px tap clearance), radius 16px. Active/pressed state shifts to `#B83220`. Full-width inside bottom trays.
- **Secondary / Action Outlined:** 1.5px solid border `#D93F2B`, text `#D93F2B`, transparent background. Minimum height 48px.
- **Waiter Assistance Button ("Llamar al mozo"):** Pill-shaped secondary button positioned in header or persistent drawer. Features bell icon, subtle `#EADCCF` border, `#2B2B2B` text, and quick feedback toast.

### 2. Category Chips & Badges
- **Category Navigation Chips:** Unselected chips are plain muted text, without box or border. The active chip is a soft pill (brand at 10%, 1px border at 25%) with `#B83220` text that slides to the chosen section; solid red stays reserved for adding and ordering. Pill height 36px inside a 44px touch target; the rail fades at both edges to hint at more sections. The waiter's "Agregar pedido" still uses the previous boxed chips.
- **Status / Dietary Badges:** Compact pills (height 22px, text `11px`). Promo badges use `#F2B134` (Gold) background with `#2B2B2B` text. Veggie/Vegan badges use `#E8F5E9` background with `#2E7D32` (Emerald Green) text.

### 3. Dish & Menu Cards
- **Orientation:** Horizontal card structure optimized for 390px screens. Left side features dish title, description clamp (2 lines max), price (`Bs XX,XX`), and inline stepper or "Agregar" button. Right side features an 84×84px squircle image slot (lazy-loaded with warm cream placeholder).
- **Surface:** Pure white `#FFFFFF` background with `1px solid #EADCCF` boundary. Pressed state provides immediate visual feedback via a `#FBF5EE` tone.

### 4. Quantity Steppers
- Integrated controls for adjusting counts (`-` / `count` / `+`). Minimum height 40px, minimum tap targets 44×44px for the decrement and increment icons to prevent accidental mis-taps. Boundary enclosed in `1px solid #EADCCF`.

### 5. Customization Sheets (Modals)
- Slide-up bottom sheets anchored to viewport bottom with rounded top corners (20px). Contains dish variants (e.g., "Término de la carne", "Guarnición") organized with 48px tall radio list rows and optional checkbox groups with clear pricing modifiers (`+Bs 5,00`).

### 6. Table & Service Indicator
- Sticky table badge located prominently in header: e.g., `Mesa 4 • El Fogón`. Clean typographic tag assuring the diner that their orders automatically route to their current physical station without requiring login credentials.
