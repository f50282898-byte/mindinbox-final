"use client";

import { useTheme } from "@/components/ThemeProvider";

export interface PhilosopherPortraitProps {
  id: string;
  alt?: string;
  size?: 160 | 320 | 480;
  width?: number;
  height?: number;
  className?: string;
  eager?: boolean;
}

/**
 * Theme-adaptive fine graphite pencil portrait.
 *
 * Automatically swaps between the Morning edition (warm charcoal graphite on
 * #F5F1E8 parchment) and the Night edition (champagne-silver pencil lines on
 * #0E1118 obsidian) so every portrait melts invisibly into the surface.
 */
export function PhilosopherPortrait({
  id,
  alt = "",
  size = 160,
  width = 48,
  height = 48,
  className = "",
  eager = false,
}: PhilosopherPortraitProps) {
  const { theme } = useTheme();
  const suffix = theme === "light" ? "" : "-dark";
  const base = `/images/philosophers/${id}${suffix}`;

  return (
    <picture className="block size-full">
      <source srcSet={`${base}-${size}.avif`} type="image/avif" />
      <source srcSet={`${base}-${size}.webp`} type="image/webp" />
      <img
        src={`${base}.webp`}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className={`size-full object-cover transition-opacity duration-500 ${
          theme === "light" ? "bg-[#F5F1E8]" : "bg-[#0E1118]"
        } ${className}`}
      />
    </picture>
  );
}

export default PhilosopherPortrait;
