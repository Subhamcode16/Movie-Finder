import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookmarkSimple,
  Sparkle,
  Star,
  Trash,
  X,
} from "@phosphor-icons/react";
import type { MovieItem } from "../types";
import { PosterArtwork } from "./Primitives";

export function WatchlistDrawer({
  open,
  movies,
  onClose,
  onSelectMovie,
  onRemove,
  onClearAll,
  onFindSimilar,
}: {
  open: boolean;
  movies: MovieItem[];
  onClose: () => void;
  onSelectMovie: (movie: MovieItem) => void;
  onRemove: (movie: MovieItem) => void;
  onClearAll: () => void;
  onFindSimilar: (movie: MovieItem) => void;
}) {
  const reduce = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Saved Watchlist"
          className="fixed inset-0 z-40 flex justify-end"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/70 backdrop-blur-md"
          />

          <motion.aside
            initial={reduce ? { opacity: 0 } : { x: "100%" }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: "100%" }}
            transition={
              reduce ? { duration: 0.15 } : { type: "spring", stiffness: 360, damping: 34 }
            }
            className="relative z-10 w-full max-w-md h-full bg-[#0D0D12]/95 backdrop-blur-2xl border-l border-white/[0.1] p-6 flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <BookmarkSimple size={20} weight="fill" className="text-[#F59E0B]" />
                <div>
                  <h2 className="text-base font-bold text-[#F8FAFC]">Saved Watchlist</h2>
                  <p className="text-xs text-[#A1A1AA]">{movies.length} curated titles</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {movies.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="text-xs text-[#A1A1AA] hover:text-[#FCA5A5] px-2.5 py-1 rounded-full hover:bg-white/[0.05] cursor-pointer transition-colors"
                  >
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close watchlist"
                  className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-[#F8FAFC] cursor-pointer"
                >
                  <X size={15} weight="bold" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-5 space-y-3">
              {movies.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 text-[#A1A1AA]">
                  <BookmarkSimple size={36} weight="light" className="text-[#868690] mb-3" />
                  <p className="text-sm font-semibold text-[#F8FAFC]">Your watchlist is empty</p>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Save any film from Semantic Search or Discover Catalog to keep it pinned here across sessions.
                  </p>
                </div>
              ) : (
                movies.map((m) => (
                  <div
                    key={m.movie_id}
                    className="p-3 rounded-2xl bg-[#14141B] border border-white/[0.08] flex gap-3.5 items-center"
                  >
                    <div
                      onClick={() => onSelectMovie(m)}
                      className="w-14 h-20 rounded-xl overflow-hidden bg-[#09090D] shrink-0 cursor-pointer"
                    >
                      <PosterArtwork src={m.poster} title={m.title} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono-telemetry text-[#F59E0B]">
                        <span className="inline-flex items-center gap-0.5">
                          <Star size={11} weight="fill" />
                          {Number(m.imdb_rating).toFixed(1)}
                        </span>
                        {m.year && <span className="text-[#A1A1AA]">• {m.year}</span>}
                      </div>
                      <h3
                        onClick={() => onSelectMovie(m)}
                        className="text-sm font-bold text-[#F8FAFC] hover:text-[#E11D48] truncate cursor-pointer"
                      >
                        {m.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => onFindSimilar(m)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E4E4E7] hover:text-[#F59E0B] cursor-pointer"
                        >
                          <Sparkle size={12} />
                          Find Similar
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemove(m)}
                      aria-label={`Remove ${m.title}`}
                      className="p-2 rounded-full text-[#868690] hover:text-[#EF4444] hover:bg-white/[0.05] cursor-pointer transition-colors"
                    >
                      <Trash size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
