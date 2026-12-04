import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  Compass,
  MagnifyingGlass,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import type { DiscoverResponse, MovieItem } from "../types";
import { PosterCollection } from "./PosterCollection";
import { BentoSkeletonGrid } from "./BentoMovieGrid";
import { DoubleBezel, NumberTicker, PrimaryIslandButton } from "./Primitives";

export function DiscoverCatalogView({
  genres,
  watchlistIds,
  onToggleWatchlist,
  onSelectMovie,
  onFindSimilar,
}: {
  genres: string[];
  watchlistIds: Set<number>;
  onToggleWatchlist: (movie: MovieItem) => void;
  onSelectMovie: (movie: MovieItem, layoutKey: string) => void;
  onFindSimilar: (movie: MovieItem) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("All Genres");
  const [era, setEra] = useState("all");
  const [minRating, setMinRating] = useState(7.0);
  const [sortBy, setSortBy] = useState("popular");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<DiscoverResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCatalog = useCallback(
    async (opts?: {
      kw?: string;
      g?: string;
      e?: string;
      r?: number;
      s?: string;
      p?: number;
    }) => {
      const qVal = (opts?.kw ?? keyword).trim();
      const gVal = opts?.g ?? selectedGenre;
      const eVal = opts?.e ?? era;
      const rVal = opts?.r ?? minRating;
      const sVal = opts?.s ?? sortBy;
      const pVal = opts?.p ?? page;

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          genre: gVal,
          min_rating: String(rVal),
          era: eVal,
          sort: sVal,
          q: qVal,
          page: String(pVal),
          limit: "12",
        });
        const res = await fetch(`/api/discover?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as DiscoverResponse;
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load catalog");
      } finally {
        setLoading(false);
      }
    },
    [keyword, selectedGenre, era, minRating, sortBy, page]
  );

  useEffect(() => {
    fetchCatalog({ p: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <section aria-labelledby="discover-heading">
      <div className="max-w-4xl mb-8">
        <h1
          id="discover-heading"
          className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#F8FAFC] text-balance"
        >
          Explore 51,432 curated films across a century of cinema.
        </h1>
        <p className="text-base text-[#A1A1AA] mt-2.5 max-w-[62ch]">
          Browse by title, director, cast, genre, or release year.
        </p>
      </div>

      {/* Double-Bezel Relational Filter Bar */}
      <DoubleBezel className="mb-10" coreClassName="p-5 md:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            fetchCatalog({ p: 1 });
          }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="md:col-span-5 space-y-2">
              <label htmlFor="discover-keyword" className="block text-xs font-semibold text-[#D4D4D8]">
                Title, Director, Cast, or Keyword
              </label>
              <div className="relative">
                <MagnifyingGlass
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] pointer-events-none"
                />
                <input
                  id="discover-keyword"
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g. Christopher Nolan, Miyazaki, Whiplash..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#09090D] border border-white/[0.12] text-sm text-[#F8FAFC] placeholder:text-[#868690] focus:outline-none focus:border-[#E11D48]"
                />
              </div>
            </div>

            <div className="md:col-span-3 space-y-2">
              <label htmlFor="discover-genre" className="block text-xs font-semibold text-[#D4D4D8]">
                Genre
              </label>
              <select
                id="discover-genre"
                value={selectedGenre}
                onChange={(e) => {
                  const g = e.target.value;
                  setSelectedGenre(g);
                  setPage(1);
                  fetchCatalog({ g, p: 1 });
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/[0.12] text-sm text-[#F8FAFC] cursor-pointer focus:outline-none focus:border-[#E11D48]"
              >
                <option value="All Genres">All Genres</option>
                {genres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 space-y-2">
              <label htmlFor="discover-era" className="block text-xs font-semibold text-[#D4D4D8]">
                Release Era
              </label>
              <select
                id="discover-era"
                value={era}
                onChange={(e) => {
                  const nextEra = e.target.value;
                  setEra(nextEra);
                  setPage(1);
                  fetchCatalog({ e: nextEra, p: 1 });
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/[0.12] text-sm text-[#F8FAFC] cursor-pointer focus:outline-none focus:border-[#E11D48]"
              >
                <option value="all">All Eras</option>
                <option value="2020s">2020s</option>
                <option value="2010s">2010s</option>
                <option value="2000s">2000s</option>
                <option value="classic">Classic (&lt; 2000)</option>
              </select>
            </div>

            <div className="md:col-span-2 space-y-2">
              <label htmlFor="discover-sort" className="block text-xs font-semibold text-[#D4D4D8]">
                Sort Order
              </label>
              <select
                id="discover-sort"
                value={sortBy}
                onChange={(e) => {
                  const s = e.target.value;
                  setSortBy(s);
                  setPage(1);
                  fetchCatalog({ s, p: 1 });
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#09090D] border border-white/[0.12] text-sm text-[#F8FAFC] cursor-pointer focus:outline-none focus:border-[#E11D48]"
              >
                <option value="popular">Most Popular</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Newest First</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5">
            <div className="flex-1 max-w-md space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="discover-rating"
                  className="text-xs font-semibold text-[#D4D4D8] inline-flex items-center gap-1.5"
                >
                  <SlidersHorizontal size={14} className="text-[#F59E0B]" />
                  Minimum IMDb Rating
                </label>
                <span className="font-mono-telemetry text-sm font-semibold text-[#F59E0B]">
                  {minRating.toFixed(1)}
                </span>
              </div>
              <input
                id="discover-rating"
                type="range"
                min={0}
                max={9.5}
                step={0.1}
                value={minRating}
                onChange={(e) => setMinRating(parseFloat(e.target.value))}
                onMouseUp={() => {
                  setPage(1);
                  fetchCatalog({ p: 1 });
                }}
                onTouchEnd={() => {
                  setPage(1);
                  fetchCatalog({ p: 1 });
                }}
                className="studio-slider"
              />
            </div>

            <div className="flex items-center gap-2.5 self-end">
              <button
                type="button"
                onClick={() => {
                  setKeyword("");
                  setSelectedGenre("All Genres");
                  setEra("all");
                  setMinRating(7.0);
                  setSortBy("popular");
                  setPage(1);
                  fetchCatalog({
                    kw: "",
                    g: "All Genres",
                    e: "all",
                    r: 7.0,
                    s: "popular",
                    p: 1,
                  });
                }}
                className="px-4 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-xs font-semibold text-[#A1A1AA] hover:text-[#F8FAFC] cursor-pointer transition-colors"
              >
                Reset
              </button>
              <PrimaryIslandButton
                type="submit"
                disabled={loading}
                icon={<Compass size={16} weight="bold" />}
              >
                {loading ? "Querying..." : "Browse movies"}
              </PrimaryIslandButton>
            </div>
          </div>
        </form>
      </DoubleBezel>

      {/* Catalog Pagination & Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="inline-flex items-center gap-2 text-sm text-[#A1A1AA]">
          {data ? (
            <>
              <NumberTicker value={data.total} className="text-lg font-bold text-[#F8FAFC]" />
              <span>films matching catalog criteria</span>
            </>
          ) : (
            <span>Querying SQLite archive...</span>
          )}
        </div>

        <div className="inline-flex items-center gap-2 p-1 rounded-full bg-white/[0.035] border border-white/[0.08]">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => {
              const nextP = Math.max(1, page - 1);
              setPage(nextP);
              fetchCatalog({ p: nextP });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#F8FAFC] hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <CaretLeft size={13} weight="bold" />
            Previous
          </button>

          <span className="font-mono-telemetry text-xs text-[#A1A1AA] px-2">
            Page <strong className="text-[#F8FAFC]">{page}</strong> / {totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            disabled={loading || page >= totalPages}
            onClick={() => {
              const nextP = Math.min(totalPages, page + 1);
              setPage(nextP);
              fetchCatalog({ p: nextP });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-semibold text-[#F8FAFC] hover:bg-white/[0.08] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Next
            <CaretRight size={13} weight="bold" />
          </button>
        </div>
      </div>

      {loading ? (
        <BentoSkeletonGrid count={9} />
      ) : error ? (
        <DoubleBezel coreClassName="p-10 text-center">
          <p className="text-base font-semibold text-[#FCA5A5]">{error}</p>
        </DoubleBezel>
      ) : !data || data.results.length === 0 ? (
        <DoubleBezel coreClassName="p-12 text-center">
          <h3 className="text-lg font-bold text-[#F8FAFC]">No catalog entries matched</h3>
          <p className="text-sm text-[#A1A1AA] mt-1">
            Clear the keyword filter or lower the minimum IMDb rating.
          </p>
          <div className="mt-5">
            <button
              type="button"
              onClick={() => {
                setKeyword("");
                setSelectedGenre("All Genres");
                setEra("all");
                setMinRating(6.0);
                setPage(1);
                fetchCatalog({ kw: "", g: "All Genres", e: "all", r: 6.0, p: 1 });
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-semibold text-[#F8FAFC] cursor-pointer"
            >
              <ArrowCounterClockwise size={14} />
              Reset Archive Filters
            </button>
          </div>
        </DoubleBezel>
      ) : (
        <PosterCollection movies={data.results} saved={watchlistIds} onSave={onToggleWatchlist} onSelect={movie => onSelectMovie(movie, `discover-${movie.movie_id}`)} />
      )}
    </section>
  );
}
