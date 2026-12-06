import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowCounterClockwise,
  CaretLeft,
  CaretRight,
  MagnifyingGlass,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import type { DiscoverResponse, MovieItem } from "../types";
import { PosterCollection } from "./PosterCollection";
import { NumberTicker } from "./Primitives";

export function DiscoverCatalogView({
  genres,
  watchlistIds,
  onToggleWatchlist,
  onSelectMovie,
  onFindSimilar: _onFindSimilar,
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
          limit: "18",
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
  const hasCustomFilters =
    keyword.trim() !== "" ||
    selectedGenre !== "All Genres" ||
    era !== "all" ||
    minRating !== 7.0 ||
    sortBy !== "popular";

  function handleReset(nextMinRating = 7.0) {
    setKeyword("");
    setSelectedGenre("All Genres");
    setEra("all");
    setMinRating(nextMinRating);
    setSortBy("popular");
    setPage(1);
    fetchCatalog({
      kw: "",
      g: "All Genres",
      e: "all",
      r: nextMinRating,
      s: "popular",
      p: 1,
    });
  }

  return (
    <section aria-labelledby="discover-heading" className="discovery-content">
      <div className="editorial-tab-hero">
        <p className="section-kicker">THE ARCHIVE</p>
        <h1 id="discover-heading">
          Browse 51,432 curated films across a century of cinema.
        </h1>
        <p>
          Filter the catalog by title, director, cast, genre, release era, or IMDb rating.
        </p>
      </div>

      {/* Unified Obsidian Search & Filter Command Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          fetchCatalog({ p: 1 });
        }}
        className="search-command discover-command"
      >
        <div className="command-row">
          <div className="relative flex-1 flex items-center">
            <MagnifyingGlass
              size={18}
              className="absolute left-3.5 text-[#a1a1aa] pointer-events-none"
            />
            <input
              id="discover-keyword"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Filter by title, director, cast, or keyword..."
              className="movie-field w-full pl-10"
              aria-label="Filter by title, director, cast, or keyword"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="search-button inline-flex items-center justify-center gap-2"
          >
            {loading && <span className="btn-spinner" aria-hidden="true" />}
            <span>{loading ? "Filtering..." : "Browse movies"}</span>
          </button>
        </div>

        <div className="discover-filters-bar">
          <div className="discover-filter-field">
            <label htmlFor="discover-genre">Genre</label>
            <select
              id="discover-genre"
              value={selectedGenre}
              onChange={(e) => {
                const g = e.target.value;
                setSelectedGenre(g);
                setPage(1);
                fetchCatalog({ g, p: 1 });
              }}
            >
              <option value="All Genres">All Genres</option>
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="discover-filter-field">
            <label htmlFor="discover-era">Release era</label>
            <select
              id="discover-era"
              value={era}
              onChange={(e) => {
                const nextEra = e.target.value;
                setEra(nextEra);
                setPage(1);
                fetchCatalog({ e: nextEra, p: 1 });
              }}
            >
              <option value="all">All Eras</option>
              <option value="2020s">2020s</option>
              <option value="2010s">2010s</option>
              <option value="2000s">2000s</option>
              <option value="classic">Classic (&lt; 2000)</option>
            </select>
          </div>

          <div className="discover-filter-field">
            <label htmlFor="discover-sort">Sort by</label>
            <select
              id="discover-sort"
              value={sortBy}
              onChange={(e) => {
                const s = e.target.value;
                setSortBy(s);
                setPage(1);
                fetchCatalog({ s, p: 1 });
              }}
            >
              <option value="popular">Most Popular</option>
              <option value="rating">Highest Rated</option>
              <option value="newest">Newest First</option>
            </select>
          </div>

          <div className="discover-rating-field">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="discover-rating" className="inline-flex items-center gap-1.5">
                <SlidersHorizontal size={13} className="text-[#fb7185]" />
                <span>Min IMDb</span>
              </label>
              <span className="font-mono-telemetry text-xs font-semibold text-[#e5c184]">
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

          {hasCustomFilters && (
            <button
              type="button"
              onClick={() => handleReset(7.0)}
              className="discover-reset-btn"
            >
              <ArrowCounterClockwise size={14} />
              Reset
            </button>
          )}
        </div>
      </form>

      {/* Catalog Count & Pagination */}
      <div className="discover-toolbar">
        <div className="discover-count">
          {data ? (
            <>
              <NumberTicker value={data.total} className="font-semibold text-[#f8fafc]" />
              <span>films matching your filters</span>
            </>
          ) : (
            <span className="loading-text-shimmer">Loading catalog...</span>
          )}
        </div>

        <div className="discover-pagination">
          <button
            type="button"
            disabled={loading || page <= 1}
            onClick={() => {
              const nextP = Math.max(1, page - 1);
              setPage(nextP);
              fetchCatalog({ p: nextP });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            <CaretLeft size={13} weight="bold" />
            Previous
          </button>

          <span className="font-mono-telemetry text-xs text-[#a1a1aa] px-2">
            Page <strong className="text-[#f8fafc]">{page}</strong> / {totalPages.toLocaleString()}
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
          >
            Next
            <CaretRight size={13} weight="bold" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="poster-collection" aria-label="Loading catalog films">
          {Array.from({ length: 18 }, (_, i) => (
            <div key={i} className="poster-skeleton-card">
              <div className="poster-skeleton-media skeleton-shimmer" />
              <div className="poster-skeleton-line skeleton-shimmer w-4/5" />
              <div className="poster-skeleton-line skeleton-shimmer w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="live-lookup-notice" role="alert">
          <span>Could not load the catalog ({error}).</span>
          <button type="button" onClick={() => fetchCatalog({ p: page })}>
            Retry
          </button>
        </div>
      ) : !data || data.results.length === 0 ? (
        <div className="live-lookup-notice" role="status">
          <span>
            No catalog entries matched those filters. Try lowering the minimum IMDb rating or clearing the keyword.
          </span>
          <button type="button" onClick={() => handleReset(6.0)}>
            Reset filters
          </button>
        </div>
      ) : (
        <PosterCollection
          movies={data.results}
          saved={watchlistIds}
          onSave={onToggleWatchlist}
          onSelect={(movie) => onSelectMovie(movie, `discover-${movie.movie_id}`)}
        />
      )}
    </section>
  );
}
