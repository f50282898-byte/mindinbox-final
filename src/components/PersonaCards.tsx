"use client";

import { PERSONAS, type Persona } from "@/lib/ai/personas";

/**
 * Compact Philosopher Selector — sleek AI-app style cards.
 *
 * Replaces bulky rectangular boxes with refined, theme-adaptive pill cards
 * displaying circular portrait medallions, Arabic/English names, and school
 * epithets while preserving full radiogroup accessibility contracts.
 */
export function PersonaCards({
  selectedId,
  onSelect,
  compact = false,
}: {
  selectedId: string;
  onSelect: (id: string) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="اختر فيلسوفك"
      className={
        compact
          ? "grid grid-cols-2 gap-2 sm:grid-cols-3"
          : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
      }
    >
      {PERSONAS.map((p) => (
        <PersonaCard
          key={p.id}
          persona={p}
          selected={p.id === selectedId}
          compact={compact}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function PersonaCard({
  persona,
  selected,
  compact,
  onSelect,
}: {
  persona: Persona;
  selected: boolean;
  compact: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={`${persona.nameAr} - ${persona.epithetAr}`}
      onClick={() => onSelect(persona.id)}
      className={`persona-choice group relative flex items-center gap-3 rounded-2xl border text-start transition-all duration-200 min-h-[44px] min-w-[44px] ${
        compact ? "px-3 py-2.5" : "px-3.5 py-3"
      } ${
        selected
          ? "border-gold/60 bg-gold/10 shadow-[0_0_20px_rgba(var(--gold),0.12)] ring-1 ring-gold/40"
          : "border-hairline bg-surface-1 hover:border-gold/40 hover:bg-surface-2"
      }`}
    >
      <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/30 bg-surface-solid shadow-sm">
        <picture>
          <source srcSet={`/images/philosophers/${persona.id}-160.avif`} type="image/avif" />
          <source srcSet={`/images/philosophers/${persona.id}-160.webp`} type="image/webp" />
          <img
            src={`/images/philosophers/${persona.id}.webp`}
            alt=""
            width={44}
            height={44}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </picture>
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -end-0.5 flex size-4 items-center justify-center rounded-full border border-gold/40 bg-surface-solid text-[8px] text-gold-light"
        >
          {persona.symbol}
        </span>
      </div>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-1.5">
          <span className="display-arabic truncate text-sm font-bold text-ink-1 group-hover:text-gold-light transition-colors">
            {persona.nameAr}
          </span>
          {!compact && (
            <span className="display-latin shrink-0 text-[9px] tracking-wider text-ink-3 uppercase">
              {persona.nameEn}
            </span>
          )}
        </span>
        <span className="display-arabic mt-0.5 block truncate text-[11px] font-medium text-gold-muted">
          {persona.epithetAr}
        </span>
        {!compact && (
          <span className="mt-0.5 block truncate text-[11px] text-ink-3">
            {persona.focusAr}
          </span>
        )}
      </span>
    </button>
  );
}

export default PersonaCards;
