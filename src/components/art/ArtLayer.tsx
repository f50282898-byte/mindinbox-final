"use client";

import type { ReactNode } from "react";
import { useTheme } from "@/components/ThemeProvider";

export type ArtId =
  | "colonnade"
  | "gate"
  | "hourglass"
  | "agora"
  | "cityscape"
  | "astrolabe";

interface ArtLayerProps {
  id?: ArtId;
  className?: string;
  eager?: boolean;
  opacity?: number;
  fallback?: ReactNode;
  children?: ReactNode;
}

/**
 * Gallery-grade atmospheric light canvas per surface.
 *
 * Replaces busy clipart background illustrations with quiet architectural
 * radial light washes and subtle organic surface depth tailored for both
 * Morning (Warm Parchment) and Night (Velvet Obsidian) modes.
 */
const ATMOSPHERE: Record<
  ArtId,
  { dark: string; light: string }
> = {
  colonnade: {
    dark: "radial-gradient(ellipse 75% 55% at 70% 15%, rgba(212,175,55,0.09), transparent 65%), radial-gradient(ellipse 60% 50% at 15% 85%, rgba(120,158,196,0.06), transparent 65%)",
    light: "radial-gradient(ellipse 75% 55% at 70% 15%, rgba(140,104,24,0.09), transparent 65%), radial-gradient(ellipse 60% 50% at 15% 85%, rgba(180,145,80,0.07), transparent 65%)",
  },
  cityscape: {
    dark: "radial-gradient(ellipse 65% 45% at 50% 0%, rgba(212,175,55,0.08), transparent 70%), radial-gradient(ellipse 50% 40% at 85% 85%, rgba(110,145,130,0.05), transparent 65%)",
    light: "radial-gradient(ellipse 65% 45% at 50% 0%, rgba(140,104,24,0.07), transparent 70%), radial-gradient(ellipse 50% 40% at 85% 85%, rgba(110,145,130,0.06), transparent 65%)",
  },
  agora: {
    dark: "radial-gradient(ellipse 55% 50% at 20% 25%, rgba(120,158,196,0.08), transparent 68%), radial-gradient(ellipse 55% 50% at 80% 25%, rgba(212,175,55,0.08), transparent 68%)",
    light: "radial-gradient(ellipse 55% 50% at 20% 25%, rgba(105,130,160,0.07), transparent 68%), radial-gradient(ellipse 55% 50% at 80% 25%, rgba(140,104,24,0.07), transparent 68%)",
  },
  hourglass: {
    dark: "radial-gradient(ellipse 65% 50% at 50% 10%, rgba(197,160,89,0.08), transparent 68%)",
    light: "radial-gradient(ellipse 65% 50% at 50% 10%, rgba(140,104,24,0.08), transparent 68%)",
  },
  astrolabe: {
    dark: "radial-gradient(ellipse 70% 50% at 50% 15%, rgba(212,175,55,0.10), transparent 65%), radial-gradient(ellipse 50% 50% at 20% 75%, rgba(120,158,196,0.05), transparent 60%)",
    light: "radial-gradient(ellipse 70% 50% at 50% 15%, rgba(140,104,24,0.08), transparent 65%), radial-gradient(ellipse 50% 50% at 20% 75%, rgba(160,130,80,0.06), transparent 60%)",
  },
  gate: {
    dark: "radial-gradient(circle at 50% 20%, rgba(212,175,55,0.11), transparent 60%)",
    light: "radial-gradient(circle at 50% 20%, rgba(140,104,24,0.09), transparent 60%)",
  },
};

export function ArtLayer({
  id = "colonnade",
  className = "",
  fallback,
  children,
}: ArtLayerProps) {
  const { theme } = useTheme();
  const isLight = theme === "light";
  const spec = ATMOSPHERE[id] ?? ATMOSPHERE.colonnade;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
    >
      {fallback}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{ background: isLight ? spec.light : spec.dark }}
      />
      <div
        className="absolute inset-0 opacity-[0.025]"
        style={{
          backgroundImage:
            "radial-gradient(currentColor 0.65px, transparent 0.65px)",
          backgroundSize: "22px 22px",
        }}
      />
      {children}
    </div>
  );
}

export default ArtLayer;
