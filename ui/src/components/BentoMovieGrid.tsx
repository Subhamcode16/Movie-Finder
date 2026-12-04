import React from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  BookmarkSimple,
  Clock,
  FilmSlate,
  Sparkle,
  Star,
} from "@phosphor-icons/react";
import type { MovieItem } from "../types";
import { BorderBeam, DoubleBezel, PosterArtwork } from "./Primitives";
import { cn, formatGenreList } from "../lib/utils";

export function BentoSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      aria-label="Loading matching movies"
      className="grid grid-cols-1 md:grid-cols-12 grid-flow-dense gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => {
        const isHero = false;
        return (
          <div
            key={idx}
            className={cn(
              "rounded-[28px] p-1.5 bg-white/[0.03] border border-white/[0.06]",
              isHero
                ? "md:col-span-12 lg:col-span-8 lg:row-span-2 min-h-[420px]"
                : "md:col-span-6 lg:col-span-4 min-h-[340px]"
            )}
          >
            <div className="h-full w-full rounded-[22px] bg-[#111116] p-6 flex flex-col justify-between animate-pulse">
              <div className="h-44 rounded-2xl bg-white/[0.05]" />
              <div className="space-y-3 mt-5">
                <div className="h-5 w-2/3 rounded-full bg-white/[0.07]" />
                <div className="h-3.5 w-1/2 rounded-full bg-white/[0.05]" />
                <div className="h-3.5 w-full rounded-full bg-white/[0.04]" />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Gapless Asymmetric Bento Grid for Semantic Search & Catalog Results.
 * Mathematically interlocks for 3, 6, 9, and 12 results with zero empty cells.
 */
export function BentoMovieGrid({
  movies,
  layoutPrefix,
  watchlistIds,
  onToggleWatchlist,
  onSelectMovie,
  onFindSimilar,
  spotlightFirst = true,
}: {
  movies: MovieItem[];
  layoutPrefix: string;
  watchlistIds: Set<number>;
  onToggleWatchlist: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem, layoutKey: string) => void;
  onFindSimilar?: (movie: MovieItem) => void;
  spotlightFirst?: boolean;
}) {
  const reduce = useReducedMotion();
  const total = movies.length;

  const getSpanClass = (index: number): { span: string; variant: "spotlight" | "wide" | "standard" } => {
    if (!spotlightFirst) {
      return { span: "col-span-1 md:col-span-6 lg:col-span-4", variant: "standard" };
    }
    if (total === 1) {
      return { span: "col-span-1 md:col-span-12", variant: "spotlight" };
    }
    if (total === 2) {
      return { span: "col-span-1 md:col-span-6 lg:col-span-6", variant: "standard" };
    }
    if (total === 3) {
      if (index === 0) return { span: "col-span-1 md:col-span-12 lg:col-span-8", variant: "spotlight" };
      if (index === 1) return { span: "col-span-1 md:col-span-6 lg:col-span-4", variant: "standard" };
      return { span: "col-span-1 md:col-span-6 lg:col-span-12", variant: "wide" };
    }
    // For 6, 9, 12 (or general >= 4):
    // #0 takes 8 cols x 2 rows; #1 & #2 stack cleanly in the remaining 4 cols x 2 rows!
    if (index === 0) {
      return {
        span: "col-span-1 md:col-span-12 lg:col-span-8 lg:row-span-2",
        variant: "spotlight",
      };
    }
    return { span: "col-span-1 md:col-span-6 lg:col-span-4", variant: "standard" };
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 grid-flow-dense gap-5">
      {movies.map((movie, idx) => {
        const { span, variant } = getSpanClass(idx);
        const isSaved = watchlistIds.has(movie.movie_id);
        const genres = formatGenreList(movie.genres).slice(0, 3);
        const layoutKey = `${layoutPrefix}-card-${movie.movie_id}`;

        if (variant === "spotlight") {
          return (
            <motion.article
              key={movie.movie_id}
              layoutId={reduce ? undefined : layoutKey}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className={cn("group", span)}
            >
              <DoubleBezel interactive className="h-full">
                <BorderBeam duration={14} size={240} />

                {/* Atmospheric Backdrop Header */}
                <div
                  onClick={() => onSelectMovie(movie, layoutKey)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectMovie(movie, layoutKey);
                    }
                  }}
                  aria-label={`Inspect ${movie.title}`}
                  className="relative h-64 sm:h-72 lg:h-80 w-full overflow-hidden bg-[#0A0A0E] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                >
                  <PosterArtwork
                    src={movie.backdrop || movie.poster}
                    title={movie.title}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#111116] via-[#111116]/55 to-transparent"
                  />

                  {/* Top Telemetry Strip */}
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#070709]/85 border border-[#E11D48]/50 text-[11px] font-semibold text-[#F8FAFC]">
                      <Sparkle size={13} weight="fill" className="text-[#E11D48]" />
                      Top Semantic Match
                    </span>

                    <div className="flex items-center gap-2">
                      {movie.similarity_score != null && (
                        <span className="font-mono-telemetry text-[11px] px-2.5 py-1 rounded-full bg-[#070709]/85 border border-white/[0.14] text-[#F8FAFC]">
                          Related result
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono-telemetry text-xs font-semibold px-2.5 py-1 rounded-full bg-[#070709]/85 border border-[#F59E0B]/45 text-[#F59E0B]">
                        <Star size={12} weight="fill" />
                        {Number(movie.imdb_rating).toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Spotlight Content Core */}
                <div className="relative px-6 pb-6 -mt-16 flex flex-col sm:flex-row gap-5 items-start">
                  <div
                    onClick={() => onSelectMovie(movie, layoutKey)}
                    className="hidden sm:block w-28 lg:w-32 aspect-[2/3] rounded-2xl overflow-hidden border border-white/[0.16] shadow-2xl shrink-0 bg-[#0B0B0F] cursor-pointer"
                  >
                    <PosterArtwork src={movie.poster} title={movie.title} />
                  </div>

                  <div className="flex-1 min-w-0 pt-2 sm:pt-10">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA] mb-1.5">
                      {movie.year && <span className="font-mono-telemetry text-[#F8FAFC]">{movie.year}</span>}
                      {movie.runtime > 0 && (
                        <span className="inline-flex items-center gap-1">
                          • <Clock size={13} /> {movie.runtime} min
                        </span>
                      )}
                      {genres.map((g) => (
                        <span
                          key={g}
                          className="px-2.5 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-[11px] text-[#E4E4E7]"
                        >
                          {g}
                        </span>
                      ))}
                    </div>

                    <h3
                      onClick={() => onSelectMovie(movie, layoutKey)}
                      className="text-2xl lg:text-3xl font-bold tracking-tight text-[#F8FAFC] hover:text-[#E11D48] transition-colors cursor-pointer"
                    >
                      {movie.title}
                    </h3>

                    {movie.tagline && (
                      <p className="text-sm italic text-[#A1A1AA] mt-1 line-clamp-1">{movie.tagline}</p>
                    )}

                    <p className="text-sm text-[#D4D4D8] leading-relaxed mt-3 line-clamp-3 max-w-[68ch]">
                      {movie.overview}
                    </p>

                    {movie.directors && (
                      <p className="text-xs text-[#A1A1AA] mt-3">
                        <span className="text-[#868690] font-medium">Directed by </span>
                        <span className="text-[#F8FAFC] font-medium">{movie.directors}</span>
                      </p>
                    )}

                    {/* Spotlight Actions */}
                    <div className="flex flex-wrap items-center gap-2.5 mt-5">
                      <button
                        type="button"
                        onClick={() => onSelectMovie(movie, layoutKey)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#B91C3C] hover:bg-[#E11D48] text-white text-xs font-semibold cursor-pointer transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#F59E0B]"
                      >
                        <FilmSlate size={15} weight="regular" />
                        <span>Inspect &amp; Trailer</span>
                        <ArrowUpRight size={14} weight="bold" />
                      </button>

                      {onFindSimilar && (
                        <button
                          type="button"
                          onClick={() => onFindSimilar(movie)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-semibold text-[#F8FAFC] cursor-pointer transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                        >
                          <Sparkle size={14} className="text-[#F59E0B]" />
                          <span>Find Similar</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(movie)}
                        aria-label={isSaved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#E11D48]",
                          isSaved
                            ? "bg-[#F59E0B]/15 border-[#F59E0B]/45 text-[#F59E0B]"
                            : "bg-white/[0.03] hover:bg-white/[0.08] border-white/[0.1] text-[#A1A1AA] hover:text-[#F8FAFC]"
                        )}
                      >
                        <BookmarkSimple size={14} weight={isSaved ? "fill" : "regular"} />
                        <span>{isSaved ? "Saved" : "Save"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </DoubleBezel>
            </motion.article>
          );
        }

        // Standard or Wide Double-Bezel Card
        return (
          <motion.article
            key={movie.movie_id}
            layoutId={reduce ? undefined : layoutKey}
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.28,
              delay: reduce ? 0 : Math.min(idx * 0.04, 0.24),
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn("group", span)}
          >
            <DoubleBezel
              interactive
              className="h-full"
              coreClassName={cn(
                "flex flex-col",
                variant === "wide" && "lg:flex-row lg:items-center"
              )}
            >
              {/* Compact Poster / Backdrop Header */}
              <div
                onClick={() => onSelectMovie(movie, layoutKey)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectMovie(movie, layoutKey);
                  }
                }}
                aria-label={`Inspect ${movie.title}`}
                className={cn(
                  "relative overflow-hidden bg-[#0A0A0E] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E11D48]",
                  variant === "wide" ? "h-52 lg:h-full lg:w-72 shrink-0" : "h-52 w-full"
                )}
              >
                <PosterArtwork
                  src={movie.backdrop || movie.poster}
                  title={movie.title}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#111116] via-transparent to-black/35"
                />

                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono-telemetry text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#070709]/85 border border-[#F59E0B]/45 text-[#F59E0B]">
                    <Star size={11} weight="fill" />
                    {Number(movie.imdb_rating).toFixed(1)}
                  </span>

                  {movie.similarity_score != null && (
                    <span className="font-mono-telemetry text-[11px] px-2.5 py-0.5 rounded-full bg-[#070709]/85 border border-white/[0.14] text-[#E4E4E7]">
                      Related result
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#A1A1AA] mb-1">
                    <span className="truncate">{genres.join(" • ") || "Cinema"}</span>
                    {movie.year && <span className="font-mono-telemetry shrink-0">{movie.year}</span>}
                  </div>

                  <h3
                    onClick={() => onSelectMovie(movie, layoutKey)}
                    className="text-lg font-bold tracking-tight text-[#F8FAFC] hover:text-[#E11D48] transition-colors cursor-pointer line-clamp-1"
                  >
                    {movie.title}
                  </h3>

                  <p className="text-xs text-[#A1A1AA] leading-relaxed mt-2 line-clamp-2">
                    {movie.overview}
                  </p>
                </div>

                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMovie(movie, layoutKey)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC] hover:text-[#E11D48] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                  >
                    <span>Details &amp; Trailer</span>
                    <ArrowUpRight size={13} weight="bold" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    {onFindSimilar && (
                      <button
                        type="button"
                        onClick={() => onFindSimilar(movie)}
                        title="Find semantically similar movies"
                        aria-label={`Find movies similar to ${movie.title}`}
                        className="p-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[#A1A1AA] hover:text-[#F59E0B] cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48]"
                      >
                        <Sparkle size={13} />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onToggleWatchlist(movie)}
                      aria-label={isSaved ? `Remove ${movie.title} from watchlist` : `Save ${movie.title} to watchlist`}
                      className={cn(
                        "p-1.5 rounded-full border cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#E11D48]",
                        isSaved
                          ? "bg-[#F59E0B]/15 border-[#F59E0B]/45 text-[#F59E0B]"
                          : "bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-[#A1A1AA] hover:text-[#F8FAFC]"
                      )}
                    >
                      <BookmarkSimple size={13} weight={isSaved ? "fill" : "regular"} />
                    </button>
                  </div>
                </div>
              </div>
            </DoubleBezel>
          </motion.article>
        );
      })}
    </div>
  );
}
