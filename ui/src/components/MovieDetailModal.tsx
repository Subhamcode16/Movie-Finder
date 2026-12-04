import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  BookmarkSimple,
  BookOpenText,
  Clock,
  FilmSlate,
  Sparkle,
  Star,
  X,
} from "@phosphor-icons/react";
import type { EnrichResponse, MovieItem } from "../types";
import { PosterArtwork } from "./Primitives";
import { cn, formatGenreList } from "../lib/utils";

export function MovieDetailModal({
  selection,
  isSaved,
  onClose,
  onToggleWatchlist,
  onFindSimilar,
}: {
  selection: { movie: MovieItem; layoutKey: string } | null;
  isSaved: boolean;
  onClose: () => void;
  onToggleWatchlist: (movie: MovieItem) => void;
  onFindSimilar: (movie: MovieItem) => void;
}) {
  const [enrich, setEnrich] = useState<EnrichResponse | null>(null);
  const [enrichLoading, setEnrichLoading] = useState(false);
  const reduce = useReducedMotion();

  const movie = selection?.movie ?? null;
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!movie) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => dialogRef.current?.querySelector<HTMLButtonElement>("button")?.focus());
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button, a[href], video[controls], [tabindex="0"]') || []).filter(el => el.getClientRects().length);
      const first = nodes[0], last = nodes[nodes.length - 1];
      if(event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if(!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trap);
    return () => { cancelAnimationFrame(frame); document.body.style.overflow = overflow; document.removeEventListener("keydown",trap); previous?.focus(); };
  }, [movie]);

  useEffect(() => {
    if (!movie) {
      setEnrich(null);
      return;
    }
    let cancelled = false;
    setEnrichLoading(true);
    setEnrich(null);

    fetch(`/api/movie/${movie.movie_id}/enrich`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: EnrichResponse | null) => {
        if (!cancelled && data) setEnrich(data);
      })
      .catch(() => {
        // Optional live enrichment
      })
      .finally(() => {
        if (!cancelled) setEnrichLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [movie]);

  return (
    <AnimatePresence>
      {selection && movie && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-movie-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
        >
          {/* Fixed Backdrop Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-xl"
          />

          {/* Shared-Element Morphing Double-Bezel Dialog */}
          <motion.div
            layoutId={undefined}
            initial={reduce ? { opacity: 0 } : undefined}
            animate={reduce ? { opacity: 1 } : undefined}
            exit={reduce ? { opacity: 0 } : undefined}
            transition={
              reduce ? { duration: 0.15 } : { type: "spring", stiffness: 360, damping: 32 }
            }
            className="relative z-10 w-full max-w-3xl max-h-[90dvh] rounded-[30px] p-1.5 bg-[#111116] border border-white/[0.14] shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col"
          >
            <div className="relative w-full flex-1 overflow-y-auto rounded-[24px] bg-[#111116] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close movie details"
                className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#070709]/85 hover:bg-[#E11D48] border border-white/[0.16] flex items-center justify-center text-[#F8FAFC] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
              >
                <X size={17} weight="bold" />
              </button>

              {/* Atmospheric Widescreen Backdrop */}
              <div className="relative h-56 sm:h-64 w-full bg-[#09090D] overflow-hidden">
                <PosterArtwork
                  src={movie.backdrop || movie.poster}
                  title={movie.title}
                  className="w-full h-full object-cover opacity-80"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111116] via-[#111116]/45 to-black/30"
                />
              </div>

              {/* Modal Body */}
              <div className="px-6 sm:px-8 pb-8 -mt-20 relative z-10">
                <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-end">
                  <div className="w-28 sm:w-36 aspect-[2/3] rounded-2xl overflow-hidden border-2 border-white/[0.16] shadow-2xl bg-[#0A0A0E] shrink-0">
                    <PosterArtwork src={movie.poster} title={movie.title} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="inline-flex items-center gap-1 font-mono-telemetry text-xs font-semibold px-2.5 py-1 rounded-full bg-[#070709]/90 border border-[#F59E0B]/45 text-[#F59E0B]">
                        <Star size={12} weight="fill" />
                        {Number(movie.imdb_rating).toFixed(1)}
                        <span className="text-[#A1A1AA] font-normal ml-1">
                          ({Number(movie.num_votes || 0).toLocaleString()} votes)
                        </span>
                      </span>

                      {movie.similarity_score != null && (
                        <span className="font-mono-telemetry text-xs px-2.5 py-1 rounded-full bg-[#070709]/90 border border-white/[0.14] text-[#F8FAFC]">
                          Related result
                        </span>
                      )}

                      {movie.runtime > 0 && (
                        <span className="inline-flex items-center gap-1 text-xs text-[#D4D4D8] px-2.5 py-1 rounded-full bg-white/[0.05]">
                          <Clock size={13} />
                          {movie.runtime} min
                        </span>
                      )}
                    </div>

                    <h2
                      id="modal-movie-title"
                      className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F8FAFC]"
                    >
                      {movie.title}{" "}
                      {movie.year && (
                        <span className="font-normal text-[#A1A1AA] text-xl">({movie.year})</span>
                      )}
                    </h2>

                    {movie.tagline && (
                      <p className="text-sm italic text-[#E11D48] mt-1">{movie.tagline}</p>
                    )}

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {formatGenreList(movie.genres).map((g) => (
                        <span
                          key={g}
                          className="px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.09] text-xs text-[#E4E4E7]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Primary Modal Actions */}
                <div className="flex flex-wrap items-center gap-2.5 mt-6 pb-6 border-b border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => onFindSimilar(movie)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#B91C3C] hover:bg-[#E11D48] text-white text-xs font-semibold cursor-pointer transition-colors active:scale-[0.98]"
                  >
                    <Sparkle size={14} weight="fill" />
                    Find similar movies
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(movie)}
                    className={cn(
                      "inline-flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors active:scale-[0.98]",
                      isSaved
                        ? "bg-[#F59E0B]/15 border-[#F59E0B]/45 text-[#F59E0B]"
                        : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.12] text-[#F8FAFC]"
                    )}
                  >
                    <BookmarkSimple size={14} weight={isSaved ? "fill" : "regular"} />
                    {isSaved ? "Saved in Watchlist" : "Add to Watchlist"}
                  </button>

                  {movie.tconst && (
                    <a
                      href={`https://www.imdb.com/title/${movie.tconst}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-semibold text-[#F8FAFC] transition-colors"
                    >
                      <FilmSlate size={14} />
                      Open on IMDb
                      <ArrowUpRight size={13} weight="bold" />
                    </a>
                  )}

                  {enrich?.wiki_url && (
                    <a
                      href={enrich.wiki_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs font-semibold text-[#F8FAFC] transition-colors"
                    >
                      <BookOpenText size={14} />
                      Wikipedia
                      <ArrowUpRight size={13} weight="bold" />
                    </a>
                  )}
                </div>

                {/* Plot Overview & Credits */}
                <div className="mt-6 space-y-5">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] mb-2">
                      Plot Synopsis
                    </h3>
                    <p className="text-sm sm:text-[15px] text-[#E4E4E7] leading-relaxed max-w-[68ch]">
                      {movie.overview || "No synopsis available."}
                    </p>
                  </div>

                  {(movie.directors || movie.cast_members || movie.writers) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#0A0A0E] border border-white/[0.06] text-xs">
                      {movie.directors && (
                        <div>
                          <span className="text-[#868690] block mb-0.5">Director</span>
                          <span className="text-[#F8FAFC] font-semibold">{movie.directors}</span>
                        </div>
                      )}
                      {movie.writers && (
                        <div>
                          <span className="text-[#868690] block mb-0.5">Screenplay / Writers</span>
                          <span className="text-[#D4D4D8] line-clamp-2">{movie.writers}</span>
                        </div>
                      )}
                      {movie.cast_members && (
                        <div className="sm:col-span-2">
                          <span className="text-[#868690] block mb-0.5">Principal Cast</span>
                          <span className="text-[#D4D4D8] leading-relaxed">{movie.cast_members}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Live Enrichment: iTunes Trailer & Wikipedia Context */}
                  {enrichLoading && (
                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06] animate-pulse space-y-2">
                      <div className="h-3.5 w-44 rounded-full bg-white/[0.08]" />
                      <div className="h-24 rounded-xl bg-white/[0.04]" />
                    </div>
                  )}

                  {enrich?.trailer_url && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F59E0B] mb-2">
                        Live Trailer Preview (Apple iTunes API)
                      </h3>
                      <div className="rounded-2xl overflow-hidden border border-white/[0.1] bg-black">
                        <video
                          src={enrich.trailer_url}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full max-h-80 object-contain"
                        />
                      </div>
                    </div>
                  )}

                  {enrich?.wiki_summary && (
                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.07]">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] mb-1.5">
                        Wikipedia Encyclopedic Context
                      </h3>
                      <p className="text-xs sm:text-sm text-[#D4D4D8] leading-relaxed">
                        {enrich.wiki_summary}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
