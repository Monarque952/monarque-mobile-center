/**
 * Design tokens centralisés — MonarQue Mobile Center
 * Easily portable into another Next.js / React / Vite repository.
 * Official MonarQue Mobile Center SVG assets live in /public/brand.
 */

export const LOGO_CONFIG = {
  textMark: 'MONARQUE MOBILE CENTER',
  shortMark: 'MONARQUE',
  assetUrl: '/brand/MMC_horizontal-simple_degrade.svg' as string | null,
  compactAssetUrl: '/brand/MMC_embleme_degrade.svg',
  alt: 'Logo MonarQue Mobile Center',
} as const;

export const COLOR_TOKENS = {
  canvas: '#FFFFFF',
  surfaceSubtle: '#FBF8FE',
  surfaceSecondary: '#F7ECFF',
  surfaceSecondaryStrong: '#EED9FF',
  ink: '#0D0920',
  inkMuted: '#5C5170',
  inkSubtle: '#7A6E8F',
  brandDeep: '#2A0172',
  brandDeepHover: '#210058',
  brandElectric: '#6D00D9',
  brandMagenta: '#EA0154',
  accentCyan: '#008A96',
  accentCyanSoft: '#E6F7F8',
  borderSoft: '#E8DEF2',
  borderStrong: '#D4C2E8',
  semantic: {
    success: { fg: '#15803D', bg: '#F0FDF4', border: '#BBF7D0' },
    warning: { fg: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
    danger: { fg: '#BE123C', bg: '#FFF1F2', border: '#FECDD3' },
    info: { fg: '#008A96', bg: '#E6F7F8', border: '#B2E8EC' },
    neutral: { fg: '#4B405E', bg: '#F7ECFF', border: '#E8DEF2' },
  },
} as const;

export const GRADIENT_TOKENS = {
  primaryCta: 'linear-gradient(125deg, #2A0172 0%, #8A0BAF 55%, #EA0154 100%)',
  softSurface: 'linear-gradient(145deg, #FFFFFF 0%, #FBF6FF 55%, #F7ECFF 100%)',
} as const;

export const RADIUS_TOKENS = {
  control: '0.75rem',
  card: '1.25rem',
  sheet: '1.5rem',
} as const;

export const SHADOW_TOKENS = {
  card: '0 1px 2px rgba(37, 0, 91, 0.04), 0 8px 24px -12px rgba(37, 0, 91, 0.08)',
  cta: '0 8px 22px -8px rgba(109, 0, 217, 0.45)',
  overlay: '0 20px 50px -24px rgba(13, 9, 32, 0.28)',
} as const;

export const FOCUS_TOKENS = {
  color: COLOR_TOKENS.brandElectric,
  width: '2px',
  offset: '2px',
} as const;

export const SPACING_TOKENS = {
  sidebarWidth: '264px',
  mobileHeaderHeight: '56px',
  mobileBottomBarHeight: '64px',
} as const;

export const CURRENCY_CONFIG = {
  code: 'USD',
  symbol: '$',
  locale: 'fr-CD',
} as const;

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatMoney(amount: number, currency: 'USD' | 'CDF'): string {
  return new Intl.NumberFormat('fr-CD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateFr(iso: string, includeTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date);
}
