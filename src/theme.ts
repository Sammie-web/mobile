/**
 * Neybor design tokens — Bolt-aligned.
 *
 * The visual language mirrors the Bolt rider and driver apps:
 *  - one saturated brand green used as the single action colour
 *  - near-black ink on white surfaces, generous white space
 *  - full-bleed map canvas with floating white cards and bottom sheets
 *  - large, tight, heavy display type; small uppercase micro-labels
 *  - 12–16px radii on cards, 8–12px on controls, pill chips
 *
 * Every screen in the app reads from this file so the rider and driver
 * experiences stay one product. The same values are mirrored in the
 * Neybor web surfaces (prelaunch + admin) via CSS custom properties.
 */

export const palette = {
  /** Bolt brand green — the only action colour. */
  brand: '#34D186',
  brandPressed: '#2BB974',
  brandSoft: '#E8FAF1',
  brandInk: '#0B3B26',

  /** Near-black used for primary text and the dark CTA. */
  ink: '#12161A',
  inkSoft: '#3D454C',
  muted: '#6B7680',
  faint: '#9AA4AD',

  white: '#FFFFFF',
  canvas: '#F4F6F7',
  surface: '#FFFFFF',
  surfaceAlt: '#F7F9FA',
  line: '#E6EAED',
  lineStrong: '#D3D9DE',

  /** Status colours, kept desaturated so green stays dominant. */
  success: '#1E9E63',
  successSoft: '#E7F7EF',
  warning: '#B7791F',
  warningSoft: '#FDF4E3',
  danger: '#D14343',
  dangerSoft: '#FCECEC',
  info: '#2F6FED',
  infoSoft: '#EAF1FE',

  /** Map furniture. */
  mapPin: '#12161A',
  mapRoute: '#12161A',
  mapHalo: 'rgba(52, 209, 134, 0.18)',
  scrim: 'rgba(9, 14, 18, 0.45)',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
} as const;

export const radius = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  sheet: 24,
  pill: 999,
} as const;

/**
 * Type scale. Bolt leans on a geometric sans with very tight tracking on
 * display sizes; we approximate with the platform system face and negative
 * letter-spacing so headings read as one confident block.
 */
export const type = {
  display: { fontSize: 34, lineHeight: 38, fontWeight: '800' as const, letterSpacing: -1.2 },
  title: { fontSize: 26, lineHeight: 31, fontWeight: '800' as const, letterSpacing: -0.8 },
  heading: { fontSize: 20, lineHeight: 25, fontWeight: '700' as const, letterSpacing: -0.4 },
  subheading: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 21, fontWeight: '400' as const, letterSpacing: 0 },
  bodyStrong: { fontSize: 15, lineHeight: 21, fontWeight: '600' as const, letterSpacing: 0 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const, letterSpacing: 0 },
  smallStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const, letterSpacing: 0 },
  caption: { fontSize: 11, lineHeight: 15, fontWeight: '500' as const, letterSpacing: 0.1 },
  /** Uppercase micro-label used above values, e.g. "PICKUP". */
  overline: { fontSize: 10, lineHeight: 13, fontWeight: '700' as const, letterSpacing: 1.1 },
  button: { fontSize: 16, lineHeight: 20, fontWeight: '700' as const, letterSpacing: -0.1 },
} as const;

export const shadow = {
  /** Floating map cards. */
  card: {
    shadowColor: '#0B1A12',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /** Bottom sheets and sticky footers. */
  sheet: {
    shadowColor: '#0B1A12',
    shadowOpacity: 0.16,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  /** Small circular map controls. */
  control: {
    shadowColor: '#0B1A12',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
} as const;

export const layout = {
  /** Standard horizontal gutter for sheet and page content. */
  gutter: 20,
  /** Height of the primary CTA. */
  controlHeight: 56,
  /** Height of the compact secondary control. */
  controlHeightSm: 44,
  /** Peek height of a collapsed bottom sheet. */
  sheetPeek: 132,
  /** Tab bar height (excludes safe-area inset). */
  tabBar: 62,
} as const;

/** Bolt-style motion: quick, eased, never bouncy. */
export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
} as const;
