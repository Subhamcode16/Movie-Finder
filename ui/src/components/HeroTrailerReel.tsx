import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CaretRight,
  Play,
  Pause,
  SpeakerHigh,
  SpeakerSlash,
} from "@phosphor-icons/react";
import type {
  EnrichResponse,
  FeaturedTrailerItem,
  FeaturedTrailersResponse,
  MovieItem,
} from "../types";

const MAX_SLIDE_MS = 14000;
const STILL_SLIDE_MS = 6000;

interface Slide {
  key: string;
  movie_id: number;
  title: string;
  year: number | null;
  rating: number;
  backdrop: string;
  trailer_url: string;
  label: string;
}

function toSlide(item: FeaturedTrailerItem): Slide {
  return {
    key: `featured-${item.movie_id}`,
    movie_id: item.movie_id,
    title: item.title,
    year: item.year,
    rating: item.imdb_rating,
    backdrop: item.backdrop,
    trailer_url: item.trailer_url,
    label: "Now Playing",
  };
}

/**
 * Cinematic looping trailer reel that sits behind the hero and command studio.
 * Plays muted iTunes previews, advances on end (or after a cap), syncs to the top
 * search result when it has a trailer, and degrades to still backdrops when video
 * is unavailable or reduced motion is requested.
 */
export function HeroTrailerReel({
  syncMovie,
  suspended = false,
  onInspect,
}: {
  syncMovie: MovieItem | null;
  suspended?: boolean;
  onInspect: (movieId: number, title: string) => void;
}) {
  const reduce = useReducedMotion();
  const [featured, setFeatured] = useState<Slide[]>([]);
  const [syncSlide, setSyncSlide] = useState<Slide | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoFailed, setVideoFailed] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/featured/trailers")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: FeaturedTrailersResponse | null) => {
        if (!cancelled && data?.items?.length) setFeatured(data.items.map(toSlide));
      })
      .catch(() => {
        // Reel is decorative; stay on the plain backdrop if the API is down.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync to the top search result: use its trailer when iTunes has one.
  useEffect(() => {
    if (!syncMovie) {
      setSyncSlide(null);
      return;
    }
    let cancelled = false;
    fetch(`/api/movie/${syncMovie.movie_id}/enrich`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: EnrichResponse | null) => {
        if (cancelled) return;
        if (data?.trailer_url) {
          setSyncSlide({
            key: `sync-${syncMovie.movie_id}`,
            movie_id: syncMovie.movie_id,
            title: syncMovie.title,
            year: syncMovie.year,
            rating: syncMovie.imdb_rating,
            backdrop: syncMovie.backdrop || syncMovie.poster,
            trailer_url: data.trailer_url,
            label: "Top Match Trailer",
          });
          setIndex(0);
        } else {
          setSyncSlide(null);
        }
      })
      .catch(() => {
        if (!cancelled) setSyncSlide(null);
      });
    return () => {
      cancelled = true;
    };
  }, [syncMovie]);

  const slides = useMemo(
    () => (syncSlide ? [syncSlide, ...featured] : featured),
    [syncSlide, featured]
  );
  const safeIndex = slides.length ? index % slides.length : 0;
  const current = slides[safeIndex];

  const next = useCallback(() => {
    setIndex((i) => (slides.length ? (i + 1) % slides.length : 0));
  }, [slides.length]);

  const [dragBounds, setDragBounds] = useState(() => ({
    left: typeof window !== "undefined" ? -Math.max(120, window.innerWidth - 440) : -760,
    right: 12,
    top: typeof window !== "undefined" ? -Math.max(120, window.innerHeight - 96) : -500,
    bottom: 10,
  }));

  useEffect(() => {
    const updateBounds = () => {
      setDragBounds({
        left: -Math.max(120, window.innerWidth - 440),
        right: 12,
        top: -Math.max(120, window.innerHeight - 96),
        bottom: 10,
      });
    };
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, []);

  const canPlayVideo =
    !!current?.trailer_url && !reduce && !videoFailed[current.key];

  // Cap each slide so a long or stalled preview never freezes the slideshow.
  useEffect(() => {
    if (!current || slides.length < 2 || paused || suspended || reduce) return;
    const ms = canPlayVideo ? MAX_SLIDE_MS : STILL_SLIDE_MS;
    const t = window.setTimeout(next, ms);
    return () => window.clearTimeout(t);
  }, [current, canPlayVideo, next, slides.length, paused, suspended, reduce]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted, current]);

  useEffect(() => {
    if (!videoRef.current) return;
    if (paused || suspended) videoRef.current.pause();
    else videoRef.current.play().catch(() => {});
  }, [paused, suspended, current]);

  return (
    <>
      <div className="absolute inset-0 overflow-hidden z-0 rounded-[28px]">
      <AnimatePresence mode="sync">
        {current && (
          <motion.div
            key={current.key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.01 : 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0"
          >
            {current.backdrop && (
              <img
                src={current.backdrop}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            {canPlayVideo && (
              <video
                ref={videoRef}
                src={current.trailer_url}
                autoPlay
                muted={muted}
                playsInline
                preload="auto"
                onEnded={next}
                onError={() =>
                  setVideoFailed((prev) => ({ ...prev, [current.key]: true }))
                }
                aria-hidden="true"
                tabIndex={-1}
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scrims keep text readable and fade the reel into the page canvas */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[#070709]/15"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#070709]/90 via-[#070709]/35 to-[#070709]/10"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#070709]/90 via-[#070709]/50 to-transparent"
      />

      </div>

      {/* Now Playing controls live in a portal so they float freely across the full viewport */}
      {current && typeof document !== "undefined" && createPortal(
        <motion.div
          className="reel-controls cursor-grab active:cursor-grabbing select-none"
          drag
          dragMomentum={false}
          dragElastic={0.08}
          dragConstraints={dragBounds}
          whileDrag={{ scale: 1.02 }}
          title="Drag to reposition"
        >
          <div className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-full bg-[#0D0D12]/85 backdrop-blur-2xl border border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#F8FAFC] max-w-[220px]">
              <Play size={11} weight="fill" className="text-[#E11D48] shrink-0" />
              <span className="font-mono-telemetry text-[#A1A1AA] shrink-0">
                {current.label}
              </span>
              <span className="truncate">
                {current.title}
                {current.year ? ` (${current.year})` : ""}
              </span>
            </span>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onInspect(current.movie_id, current.title)}
              className="px-3 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-[11px] font-semibold text-[#F8FAFC] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48]"
            >
              Watch trailer
            </button>

            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => setPaused(p => !p)} aria-label={paused ? "Resume background slideshow" : "Pause background slideshow"} aria-pressed={paused} className="reel-pause">{paused ? <Play size={14}/> : <Pause size={14}/>}</button>
            {canPlayVideo && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "Unmute trailer" : "Mute trailer"}
                aria-pressed={!muted}
                className="w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.14] flex items-center justify-center text-[#F8FAFC] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48]"
              >
                {muted ? <SpeakerSlash size={14} /> : <SpeakerHigh size={14} />}
              </button>
            )}

            {slides.length > 1 && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={next}
                aria-label="Next trailer"
                className="w-7 h-7 rounded-full bg-[#B91C3C] hover:bg-[#E11D48] flex items-center justify-center text-white cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
              >
                <CaretRight size={14} weight="bold" />
              </button>
            )}
          </div>
        </motion.div>,
        document.body
      )}
    </>
  );
}
