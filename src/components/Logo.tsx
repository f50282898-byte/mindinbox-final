"use client";

import { useTheme } from "@/components/ThemeProvider";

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
 * Dual-theme Official Sanctuary Logo ("عقل في صندوق").
 *
 * Uses the authentic transparent Morning (#1F1C18) and Night (#EFE6D0 / gold accent)
 * editions derived from the project's official geometric-human emblem, so the mark
 * blends natively on both Parchment and Obsidian surfaces with zero box or backdrop artifact.
 */
export function Logo({
  size = 32,
  withWordmark = false,
  className = "",
  ariaLabel,
  priority = false,
}: LogoProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const defaultAriaLabel = `عقل في صندوق${withWordmark ? " — Mind in a Box" : ""}`;
  const src = isLight ? "/images/logo-light.webp" : "/images/logo-dark.webp";

  return (
    <span
      className={`inline-flex items-center gap-2.5 ${className}`}
      aria-hidden={withWordmark ? "true" : undefined}
    >
      <img
        src={src}
        alt={withWordmark ? "" : ariaLabel ?? defaultAriaLabel}
        width={size}
        height={size}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="shrink-0 object-contain select-none"
        style={{ width: size, height: size }}
      />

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
      .mark { stroke: #EFE6D0; }
      .ribs { stroke: #C9A962; }
    }
    @media (prefers-color-scheme: light) {
      .bg { fill: #F5F1E8; }
      .mark { stroke: #1F1C18; }
      .ribs { stroke: #8C6818; }
    }
  </style>
  <rect class="bg" width="64" height="64" rx="16"/>
  <path class="mark" d="M32 10L51 20.5V43.5L32 54L13 43.5V20.5L32 10Z" stroke-width="2.6" stroke-linejoin="round"/>
  <path class="ribs" d="M13 20.5L32 31.5L51 20.5M32 31.5V54" stroke-width="2.2" stroke-linecap="round"/>
</svg>`;
}
