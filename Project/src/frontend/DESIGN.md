---
name: Sonic Pulse
colors:
  surface: '#131316'
  surface-dim: '#131316'
  surface-bright: '#39393c'
  surface-container-lowest: '#0e0e11'
  surface-container-low: '#1b1b1e'
  surface-container: '#1f1f22'
  surface-container-high: '#2a2a2d'
  surface-container-highest: '#353438'
  on-surface: '#e4e1e6'
  on-surface-variant: '#d1c1d9'
  inverse-surface: '#e4e1e6'
  inverse-on-surface: '#303033'
  outline: '#9a8ca2'
  outline-variant: '#4e4356'
  surface-tint: '#dfb7ff'
  primary: '#dfb7ff'
  on-primary: '#4b007e'
  primary-container: '#9d00ff'
  on-primary-container: '#f7e5ff'
  inverse-primary: '#8c00e5'
  secondary: '#ffade1'
  on-secondary: '#5f004e'
  secondary-container: '#ff30d4'
  on-secondary-container: '#530044'
  tertiary: '#00dbe9'
  on-tertiary: '#00363a'
  tertiary-container: '#00767e'
  on-tertiary-container: '#aff8ff'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#f1daff'
  primary-fixed-dim: '#dfb7ff'
  on-primary-fixed: '#2d004f'
  on-primary-fixed-variant: '#6b00b0'
  secondary-fixed: '#ffd8ed'
  secondary-fixed-dim: '#ffade1'
  on-secondary-fixed: '#3b002f'
  on-secondary-fixed-variant: '#86006f'
  tertiary-fixed: '#7df4ff'
  tertiary-fixed-dim: '#00dbe9'
  on-tertiary-fixed: '#002022'
  on-tertiary-fixed-variant: '#004f54'
  background: '#131316'
  on-background: '#e4e1e6'
  surface-variant: '#353438'
typography:
  display-lg:
    fontFamily: Sora
    fontSize: 64px
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Sora
    fontSize: 40px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-lg-mobile:
    fontFamily: Sora
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Sora
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1.2'
    letterSpacing: 0.05em
  code:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.4'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 12px
  md: 24px
  lg: 48px
  xl: 80px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 64px
---

## Brand & Style
The design system is engineered to capture the raw energy of live music while maintaining the high-performance reliability required for high-traffic ticketing. The brand personality is **electric, immersive, and urgent**. It targets a digitally native audience that values speed and aesthetic "vibe" as much as functionality.

The visual style is a fusion of **Modern Dark** and **Glassmorphism**, accented by **High-Contrast** neon hits. We leverage deep obsidian surfaces to make vibrant event photography and neon UI accents pop. The interface should feel like a premium backstage pass—sleek, exclusive, and dynamic. Whitespace is used intentionally to prevent "visual noise" during high-stress checkout moments, while subtle background blurs and gradients simulate the atmospheric lighting of a concert venue.

## Colors
The palette is built on a "Vantablack" foundation to ensure maximum contrast for functional elements.

- **Primary (Electric Purple):** Used for primary actions, progress indicators, and active states. It represents the core energy of the brand.
- **Secondary (Neon Pink):** Reserved for high-urgency triggers, "Hot Tickets," and promotional highlights.
- **Tertiary (Cyan):** Used for informational elements, seat selection indicators, and success states to provide a cool balance to the warmer neon tones.
- **Surface Palette:** We use a tiered gray scale starting from `#050505` (Background) to `#1A1A1E` (Cards/Containers) and `#2C2C31` (Strokes/Dividers).
- **Functional States:** Error states use a high-saturation red (`#FF3B3B`), while warnings use a vivid amber (`#FFB800`).

## Typography
The typography strategy utilizes **Sora** for its geometric, futuristic qualities in headlines, creating a distinct "tech-forward" personality. **Inter** is used for all body copy and UI labels to ensure maximum legibility during fast-paced transactions.

For large displays, use `display-lg` with tight letter spacing to mimic concert posters. Labels and secondary metadata should utilize `label-md` with uppercase styling to create a clear hierarchy against primary body text. All headline sizes scale down by approximately 20% on mobile devices to maintain readability without overwhelming the viewport.

## Layout & Spacing
This design system employs an **8px linear scale** to maintain rhythmic consistency. The layout follows a **12-column fluid grid** for desktop and a **4-column grid** for mobile.

- **Desktop:** 64px outer margins with 24px gutters. Content is typically centered in a 1280px max-width container.
- **Mobile:** 16px outer margins with 16px gutters. 
- **Reflow Rules:** For event listings, cards transition from a 4-column layout (desktop) to a 2-column layout (tablet) and finally a 1-column stacked layout (mobile). High-density views, such as seat maps, utilize the full viewport width with a "safe-zone" padding of 16px.

## Elevation & Depth
Depth in this design system is achieved through **Tonal Layering** and **Luminous Shadows**. 

1.  **Level 0 (Floor):** Background (`#050505`).
2.  **Level 1 (Card/Surface):** Surface layer (`#121214`) with a subtle 1px border (`#2C2C31`).
3.  **Level 2 (Interactive/Hover):** Surfaces lift using a "Glow Shadow"—a diffuse shadow that inherits the color of the primary or secondary accent (e.g., 0px 8px 24px rgba(157, 0, 255, 0.2)).
4.  **Level 3 (Modals/Overlays):** Glassmorphic panels with `backdrop-filter: blur(20px)` and a 1px white-to-transparent gradient border at 10% opacity.

Avoid traditional black shadows; instead, use tinted, low-opacity shadows that match the nearest accent color to simulate light emission.

## Shapes
We use a **Rounded** (Level 2) shape language. The 0.5rem (8px) base radius provides a modern, friendly feel that balances the aggressive "dark mode" aesthetic. 

- **Small Components (Buttons, Inputs):** 8px corner radius.
- **Medium Components (Cards, Modals):** 16px corner radius (`rounded-lg`).
- **Accent Elements:** Pill shapes are used exclusively for status chips (e.g., \"Sold Out,\" \"On Sale\") to distinguish them from interactive buttons.

## Components
- **Buttons:** Primary buttons use a linear gradient (Electric Purple to Neon Pink) with white bold text. Secondary buttons are "Ghost" style with a Cyan border and text. Hover states must trigger a subtle outer glow.
- **Cards:** Event cards feature a full-bleed image header with a Glassmorphic overlay for the event date. The card body uses the Level 1 surface.
- **Inputs:** Dark backgrounds (`#1A1A1E`) with a bottom-only 2px border that "lights up" in Cyan upon focus. 
- **Seat Map:** A custom interactive component using a grid of circles. 
    - *Available:* Neutral Gray stroke.
    - *Selected:* Solid Cyan with a glow.
    - *Occupied:* Low-opacity Gray.
- **Urgency Chips:** A pulsing Neon Pink dot next to text like "Only 5 Left" to drive conversion through micro-animations.
- **Lists:** Clean, border-bottom separators using `#2C2C31` with high-contrast white primary text and muted gray metadata.
