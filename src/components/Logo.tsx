"use client";

export interface LogoProps {
  /** Visual size of the logo mark. */
  size?: number;
  /** Whether to show the wordmark next to the mark. */
  withWordmark?: boolean;
  /** Additional className. */
  className?: string;
  /** aria-label override. */
  ariaLabel?: string;
  /** Preserved for API compatibility with eager-loaded headers. */
  priority?: boolean;
}

/**
 * Dual-theme geometric Sanctuary emblem.
 *
 * Sculpted directly with theme-aware strokes and gold accents (no hardcoded
 * ivory disc), adapting effortlessly between Morning Parchment and Night Obsidian.
 */
export function Logo({
  size = 32,
  withWordmark = false,
  className = "",
  ariaLabel,
}: LogoProps) {
  const defaultAriaLabel = `عقل في صندوق${withWordmark ? " — Mind in a Box" : ""}`;

  return (
    <span
      className={`inline-flex items-center gap-2.5 ${className}`}
      aria-hidden={withWordmark ? "true" : undefined}
    >
      <span
        style={{ width: size, height: size }}
        className="relative inline-flex shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-surface-2 shadow-[var(--specular-hairline)]"
      >
        <svg
          width={Math.round(size * 0.68)}
          height={Math.round(size * 0.68)}
          viewBox="0 0 32 32"
          fill="none"
          aria-label={withWordmark ? undefined : ariaLabel ?? defaultAriaLabel}
          role={withWordmark ? undefined : "img"}
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer isometric sanctuary frame */}
          <path
            d="M16 3L27.5 9.5V22.5L16 29L4.5 22.5V9.5L16 3Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
            className="text-ink-1"
          />
          {/* Inner horizon ribs */}
          <path
            d="M4.5 9.5L16 16L27.5 9.5M16 16V29"
            stroke="rgb(var(--gold))"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Contemplative mind aperture */}
          <circle
            cx="16"
            cy="12"
            r="2.4"
            fill="rgb(var(--gold))"
          />
        </svg>
      </span>

      {withWordmark && (
        <span className="display-arabic font-bold text-lg leading-none text-ink-1">
          عقل في صندوق
        </span>
      )}
    </span>
  );
}

/**
 * Favicon / app icon generator.
 *
 * Returns a data URL for an SVG favicon that adapts to the colour scheme
 * via `prefers-color-scheme` media query inside the SVG itself.
 */
export function generateFaviconSVG(): string {
  return `<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <style>
    @media (prefers-color-scheme: dark) {
      .bg { fill: #0E1118; }
      .mark { stroke: #E6DCC6; }
      .ribs { stroke: #D4AF37; }
      .dot { fill: #D4AF37; }
    }
    @media (prefers-color-scheme: light) {
      .bg { fill: #F5F1E8; }
      .mark { stroke: #1A1714; }
      .ribs { stroke: #8C6818; }
      .dot { fill: #8C6818; }
    }
  </style>
  <rect class="bg" width="64" height="64" rx="16"/>
  <path class="mark" d="M32 10L51 20.5V43.5L32 54L13 43.5V20.5L32 10Z" stroke-width="2.6" stroke-linejoin="round"/>
  <path class="ribs" d="M13 20.5L32 31.5L51 20.5M32 31.5V54" stroke-width="2.2" stroke-linecap="round"/>
  <circle class="dot" cx="32" cy="23.5" r="4"/>
</svg>`;
}
