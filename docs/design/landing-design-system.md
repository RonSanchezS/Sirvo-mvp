---
name: Warm Culinary Hospitality
source: https://stitch.withgoogle.com/projects/7639297713710216531
colors:
  surface: '#fff8f8'
  surface-dim: '#ffcdde'
  surface-bright: '#fff8f8'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fff0f3'
  surface-container: '#ffe8ee'
  surface-container-high: '#ffe0ea'
  surface-container-highest: '#ffd9e5'
  on-surface: '#3c0322'
  on-surface-variant: '#58423b'
  inverse-surface: '#571938'
  inverse-on-surface: '#ffecf1'
  outline: '#8b7169'
  outline-variant: '#dfc0b6'
  surface-tint: '#a63b10'
  primary: '#942f02'
  on-primary: '#ffffff'
  primary-container: '#b5461b'
  on-primary-container: '#ffe5dd'
  inverse-primary: '#ffb59c'
  secondary: '#914c00'
  on-secondary: '#ffffff'
  secondary-container: '#fd983e'
  on-secondary-container: '#6a3600'
  tertiary: '#005f28'
  on-tertiary: '#ffffff'
  tertiary-container: '#1d793b'
  on-tertiary-container: '#a4ffb2'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbcf'
  primary-fixed-dim: '#ffb59c'
  on-primary-fixed: '#390c00'
  on-primary-fixed-variant: '#822700'
  secondary-fixed: '#ffdcc3'
  secondary-fixed-dim: '#ffb77f'
  on-secondary-fixed: '#2f1500'
  on-secondary-fixed-variant: '#6e3900'
  tertiary-fixed: '#9cf7aa'
  tertiary-fixed-dim: '#81da90'
  on-tertiary-fixed: '#00210a'
  on-tertiary-fixed-variant: '#005322'
  background: '#fff8f8'
  on-background: '#3c0322'
  surface-variant: '#ffd9e5'
typography:
  display-hero:
    fontFamily: Epilogue
    fontSize: 56px
    fontWeight: '600'
    lineHeight: 64px
  display-hero-mobile:
    fontFamily: Epilogue
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
  headline-lg:
    fontFamily: Epilogue
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 48px
  headline-lg-mobile:
    fontFamily: Epilogue
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  headline-md:
    fontFamily: Epilogue
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
  headline-sm:
    fontFamily: Epilogue
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
  price-lg:
    fontFamily: Epilogue
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 38px
  price-md:
    fontFamily: Epilogue
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 26px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
  body-md-bold:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
  label-interactive:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
rounded:
  sm: 0.5rem
  DEFAULT: 1rem
  md: 1.5rem
  lg: 2rem
  xl: 3rem
  full: 9999px
spacing:
  gutter: 1.25rem
  margin: 1.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system crafts an inviting, organic, and grounded digital atmosphere tailored for restaurant operators, staff, and diners across Bolivia. Rooted in the rich warmth of local markets, clay cookery, and vibrant culinary craft, the aesthetic rejects the cold, sterile tropes of generic enterprise SaaS in favor of an artisanal yet operationally robust identity.

The visual style blends **Tactile Warmth** and **Contemporary Gastronomic Polish**:
- **Tone:** Empathetic, human, dependable, and vibrant.
- **Atmosphere:** Evokes simmering terracotta pots, slow-cooked meals, and communal hospitality through warm cream canvases, deep Andean plum contrasts, and sun-dried terracotta accents.
- **Graphic Motifs:** Subtle organic arcs derived from ceramic bowls and soft, rising steam lines serve as spatial dividers, badge silhouettes, and ambient background patterns.

## Colors

The palette draws deeply from roasted spices, rich clay earth, and ripe regional produce.

### Role Tokens & Hex Mapping
- **Primary Canvas (Background):** `#FDF6EB` (Warm Crema base).
- **Secondary Surfaces:** `#F6ECDF` (Soft Crema for subtle grouping) and `#FFFFFF` (Crisp Pure White for active elevation).
- **Inverted Dark Sections:** `#4C102F` (Deep Plum base) with `#FDF6EB` typographic contrast for high-impact metrics and footer anchor points.
- **Text & Hierarchy:**
  - Headings & Primary Copy: `#4C102F` (Deep Plum).
  - Secondary / Supporting Copy: `#6E5A64` (Muted Warm Plum-Slate).
- **Interactive & Brand Accents:**
  - Primary Action: `#B5461B` (Toasted Ochre/Burnt Orange).
  - Hover / Brand Accent: `#CE5626` (Warm Searing Ochre).
  - Secondary Accent: `#E2832A` (Sunlit Amber).
- **Status & Real-time Operations:**
  - Live / Confirmed: `#1E7A3C` (Forest Earth Green). Must always pair an icon with legible text to satisfy accessibility requirements.
  - Alert / Urgency: `#9E1B1B`.
  - Pending / Prep: `#E2832A`.

## Typography

Typography establishes an immediate balance between culinary joy and operational clarity:
- **Headings & Prices (`Epilogue`, Semi-Bold 600):** Selected for its friendly, rounded geometry, structural stability, and rhythmic warmth. Used for all titles, order numbers, pricing markers, and dashboard impact metrics.
- **Body & Controls (`Inter`, Regular 400 & Semi-Bold 600):** Provides rigorous legibility across orders, customer receipts, kitchen display tickets, and system controls.

## Layout & Spacing

A structured fluid layout model provides fast navigation on POS tablets, handheld terminal views, and wide multi-station kitchen screens:
- **Desktop (1024px+):** 12-column grid, 24px gutters, 48px outer canvas margin.
- **Tablet / POS Display (768px - 1023px):** 8-column grid, 20px gutters, 32px canvas margin. Optimized for touch zones with minimum 48px button hit targets.
- **Mobile (Up to 767px):** 4-column fluid stack, 16px gutters, 20px edge margins.

## Elevation & Depth

Visual hierarchy is maintained through warm tonal layering and soft ambient light:
- **Level 0 (Canvas):** Warm Cream (`#FDF6EB`) or Contrast Inverted Plum (`#4C102F`).
- **Level 1 (Structural Containers):** `#F6ECDF` flat surfaces with soft borders (`#EADBCE`, 1px solid) for grouping kitchen orders or item configurations.
- **Level 2 (Interactive Floating Cards):** Pure White (`#FFFFFF`) with a warm ambient drop shadow tinted in deep terracotta: `0 8px 24px -4px rgba(76, 16, 47, 0.06), 0 2px 6px -1px rgba(76, 16, 47, 0.04)`.
- **Level 3 (Modals & Overlays):** `#FFFFFF` paired with an ochre-tinted diffused shadow: `0 20px 48px -12px rgba(76, 16, 47, 0.16)`. Backdrop overlay uses `#4C102F` at 40% opacity with an 8px blur.

## Shapes

The geometric signature mirrors culinary ceramics, clay platters, and softened pottery:
- **Cards & Surfaces:** Engineered with generous 20px radii (`1.25rem`) to create soft, inviting boundaries.
- **Device Mockups & POS Viewports:** Styled with 24px radii (`1.5rem`).
- **Interactive Controls (Buttons, Status Badges, Chips):** Completely pill-shaped (`9999px`) to emphasize a friendly, touch-first feel.
- **Subtle Bowls & Steam Curves:** Decorative SVG accents employ soft sinusoidal waves and parabolic bowl curves (180-degree bottom arcs) along section transitions.

## Components

### Buttons
- **Primary:** Burnt Orange background (`#B5461B`), pure white label (`#FFFFFF`), full pill shape (`rounded-full`), padded `12px 28px`. Hover shifts to `#CE5626` with slight scale (`1.02`). Active state drops to `#9E3B14`.
- **Secondary / Ghost:** Pure cream surface (`#FDF6EB`) or transparent with a 1.5px solid border in `#B5461B`, label in `#B5461B`. Full pill geometry.
- **Dark-Section Buttons:** Deep Plum sections use `#FDF6EB` pill buttons with `#4C102F` labels.

### Cards
- **Menu & Order Cards:** White background (`#FFFFFF`), 20px border radius, 1px warm border (`#EADBCE`). Padding: 20px. Hover introduces a gentle 2px upward translation and ambient warm shadow.
- **Sub-cards & Modifiers:** Soft Crema background (`#F6ECDF`), 16px radius, unbordered.

### Status Indicators (Live State)
- **Live / Kitchen Active:** Dedicated capsule chip with `#E8F5EC` background, `#1E7A3C` text, and a pulsating 8px circular dot in `#1E7A3C`. Accompanied by a cooking or clock icon and explicit text ("En Vivo" or "En Cocina") to never rely solely on color.

### Form Inputs
- **Text & Numerical Fields:** White fill (`#FFFFFF`), 12px pill-soft radius, 1.5px border in `#E4D5C5`. Text in `#4C102F`, placeholder in `#6E5A64`. Focus state triggers a 2px outline in `#B5461B` with an ambient glow (`rgba(181, 70, 27, 0.15)`).

### Selection Controls
- **Radio Buttons & Checkboxes:** Circular / squircle pill rings with `#B5461B` active fill, white internal check/dot, and muted plum (`#6E5A64`) unselected borders.

### Kitchen Order Badges & Steam Separators
- **Badges:** Small pill shapes with typography set to `label-caps` in semi-bold.
- **Dividers:** Soft horizontal rules styled with an organic central wave resembling rising steam, tinted at 15% opacity in `#6E5A64`.
