import React, { useEffect, useRef, useState } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { FilmSlate } from "@phosphor-icons/react";
import { cn } from "../lib/utils";

/**
 * Machined Double-Bezel ("Doppelrand") nested hardware enclosure.
 * Hover state lives strictly on the bezel & core surface — NEVER on child <img> elements.
 */
export function DoubleBezel({
  children,
  className,
  coreClassName,
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  coreClassName?: string;
  interactive?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[28px] p-1.5 bg-white/[0.035] border border-white/[0.085]",
        "transition-[transform,border-color,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        interactive &&
          "hover:-translate-y-0.5 hover:border-[#E11D48]/45 hover:bg-white/[0.055] hover:shadow-[0_20px_48px_-12px_rgba(225,29,72,0.18)]",
        className
      )}
    >
      <div
        className={cn(
          "relative h-full w-full rounded-[22px] bg-[#111116] overflow-hidden",
          "shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
          interactive && "transition-colors duration-200 group-hover:bg-[#15151C]",
          coreClassName
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * MagicUI BorderBeam — used strictly once to crown the #1 Top Semantic Match card.
 */
export function BorderBeam({
  size = 220,
  duration = 12,
  colorFrom = "#E11D48",
  colorTo = "#F59E0B",
}: {
  size?: number;
  duration?: number;
  colorFrom?: string;
  colorTo?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return null;

  return (
    <div
      aria-hidden="true"
      style={
        {
          "--size": size,
          "--beam-duration": duration,
          "--color-from": colorFrom,
          "--color-to": colorTo,
        } as React.CSSProperties
      }
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] border border-transparent z-20",
        "[mask-clip:padding-box,border-box] [mask-composite:intersect]",
        "[mask-image:linear-gradient(transparent,transparent),linear-gradient(#fff,#fff)]",
        "after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:animate-border-beam",
        "after:[background:linear-gradient(to_left,var(--color-from),var(--color-to),transparent)]",
        "after:[offset-anchor:90%_50%] after:[offset-path:rect(0_auto_auto_0_round_22px)]"
      )}
    />
  );
}

/**
 * GPU-friendly NumberTicker driven by Motion's useMotionValue + useSpring (zero React state re-renders).
 */
export function NumberTicker({
  value,
  decimals = 0,
  suffix = "",
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, { stiffness: 260, damping: 32 });

  useEffect(() => {
    if (reduce) {
      if (ref.current) {
        ref.current.textContent =
          value.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }) + suffix;
      }
      return;
    }
    motionVal.set(value);
  }, [value, reduce, motionVal, decimals, suffix]);

  useEffect(() => {
    const unsubscribe = springVal.on("change", (latest) => {
      if (!ref.current) return;
      ref.current.textContent =
        latest.toLocaleString(undefined, {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }) + suffix;
    });
    return () => unsubscribe();
  }, [springVal, decimals, suffix]);

  const initialFormatted =
    value.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + suffix;

  return (
    <span ref={ref} className={cn("font-mono-telemetry tabular-nums", className)}>
      {initialFormatted}
    </span>
  );
}

/**
 * Nested "Button-in-Button" primary island CTA with WCAG AA contrast and tactile active scale.
 */
export function PrimaryIslandButton({
  children,
  icon,
  className,
  disabled,
  type = "button",
  onClick,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group inline-flex items-center justify-center gap-3 rounded-full pl-5 pr-2 py-2",
        "bg-[#B91C3C] hover:bg-[#E11D48] text-white font-semibold text-sm whitespace-nowrap cursor-pointer",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]",
        "transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#F59E0B] focus-visible:outline-offset-2",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        !icon && "px-6 py-2.5",
        className
      )}
    >
      <span>{children}</span>
      {icon && (
        <span
          aria-hidden="true"
          className={cn(
            "w-8 h-8 rounded-full bg-black/25 flex items-center justify-center",
            "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
            "group-hover:translate-x-0.5 group-hover:-translate-y-[1px]"
          )}
        >
          {icon}
        </span>
      )}
    </button>
  );
}

/**
 * Poster image renderer with graceful fallback and strictly ZERO hover transform on <img>.
 */
export function PosterArtwork({
  src,
  title,
  className,
}: {
  src?: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center text-center p-5 bg-[#0C0C10] text-[#A1A1AA]",
          className
        )}
      >
        <FilmSlate size={28} weight="light" className="text-[#E11D48] mb-2" aria-hidden="true" />
        <span className="text-xs font-semibold text-[#F8FAFC] line-clamp-2">{title}</span>
        <span className="text-[11px] text-[#868690] mt-1">Artwork unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} poster`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("block w-full h-full object-cover select-none", className)}
    />
  );
}
