import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Broadcast,
  FilmSlate,
  MagnifyingGlass,
  Play,
} from "@phosphor-icons/react";
import type { LiveSearchResponse } from "../types";
import { BentoSkeletonGrid } from "./BentoMovieGrid";
import { DoubleBezel, PosterArtwork, PrimaryIslandButton } from "./Primitives";

const LIVE_SUGGESTIONS = [
  "Dune",
  "Oppenheimer",
  "Spider-Man: Across the Spider-Verse",
  "Blade Runner 2049",
  "Interstellar",
];

export function LiveApiView() {
  const [term, setTerm] = useState("Dune");
  const [data, setData] = useState<LiveSearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTrailerId, setActiveTrailerId] = useState<number | null>(null);

  const runLiveQuery = useCallback(
    async (overrideTerm?: string) => {
      const q = (overrideTerm ?? term).trim();
      if (!q) return;
      setLoading(true);
      setError(null);
      setActiveTrailerId(null);

      try {
        const res = await fetch(`/api/live/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as LiveSearchResponse;
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Live API lookup failed");
      } finally {
        setLoading(false);
      }
    },
    [term]
  );

  useEffect(() => {
    runLiveQuery("Dune");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section aria-labelledby="live-heading">
      <div className="max-w-4xl mb-8">
        <h1
          id="live-heading"
          className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#F8FAFC] text-balance"
        >
          Real-time trailers &amp; live cinema intelligence.
        </h1>
        <p className="text-base text-[#A1A1AA] mt-2.5 max-w-[62ch]">
          Queries Apple iTunes Movie Search and IMDb Live Suggestion APIs on demand for playable previews and current releases.
        </p>
      </div>

      {/* Live Search Command Box */}
      <DoubleBezel className="mb-12" coreClassName="p-5 md:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runLiveQuery();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="live-query-input" className="block text-xs font-semibold text-[#D4D4D8] mb-2">
              Live Title or Franchise Search
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <MagnifyingGlass
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#A1A1AA] pointer-events-none"
                />
                <input
                  id="live-query-input"
                  type="text"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder="Search live iTunes trailers & IMDb releases..."
                  required
                  className="w-full h-12 pl-11 pr-4 rounded-full bg-[#09090D] border border-white/[0.12] text-[#F8FAFC] placeholder:text-[#868690] text-sm focus:outline-none focus:border-[#E11D48]"
                />
              </div>
              <PrimaryIslandButton
                type="submit"
                disabled={loading}
                icon={<Broadcast size={15} weight="bold" />}
              >
                {loading ? "Fetching..." : "Query Live APIs"}
              </PrimaryIslandButton>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#A1A1AA] mr-1">Popular streams:</span>
            {LIVE_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setTerm(s);
                  runLiveQuery(s);
                }}
                className="px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-[#E11D48]/15 border border-white/[0.09] hover:border-[#E11D48]/45 text-xs font-medium text-[#E4E4E7] cursor-pointer transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </form>
      </DoubleBezel>

      {loading ? (
        <BentoSkeletonGrid count={6} />
      ) : error ? (
        <DoubleBezel coreClassName="p-10 text-center">
          <p className="text-base font-semibold text-[#FCA5A5]">{error}</p>
        </DoubleBezel>
      ) : (
        <div className="space-y-16">
          {/* iTunes Playable Trailers */}
          <div>
            <div className="flex items-baseline justify-between gap-4 mb-5">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#F8FAFC]">
                iTunes Movies &amp; Trailer Streams
              </h2>
              <span className="font-mono-telemetry text-xs text-[#A1A1AA]">
                {data?.itunes_results.length ?? 0} live streams
              </span>
            </div>

            {!data?.itunes_results.length ? (
              <DoubleBezel coreClassName="p-8 text-center text-sm text-[#A1A1AA]">
                No live iTunes trailer streams matched &ldquo;{data?.query}&rdquo;.
              </DoubleBezel>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {data.itunes_results.map((item) => {
                  const isPlaying = activeTrailerId === item.track_id;
                  return (
                    <DoubleBezel key={item.track_id} interactive className="h-full" coreClassName="flex flex-col">
                      <div className="relative h-60 w-full bg-[#09090D] overflow-hidden">
                        {isPlaying && item.preview_url ? (
                          <video
                            src={item.preview_url}
                            controls
                            autoPlay
                            playsInline
                            className="w-full h-full object-contain bg-black"
                          />
                        ) : (
                          <>
                            <PosterArtwork src={item.poster} title={item.title} />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-[#111116] via-[#111116]/25 to-black/30"
                            />
                            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                              {item.content_rating && (
                                <span className="font-mono-telemetry text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#070709]/85 border border-white/[0.15] text-[#F8FAFC]">
                                  {item.content_rating}
                                </span>
                              )}
                              {item.year && (
                                <span className="font-mono-telemetry text-[11px] px-2.5 py-0.5 rounded-full bg-[#070709]/85 border border-white/[0.12] text-[#E4E4E7]">
                                  {item.year}
                                </span>
                              )}
                            </div>

                            {item.preview_url && (
                              <button
                                type="button"
                                onClick={() => setActiveTrailerId(item.track_id)}
                                aria-label={`Play trailer preview for ${item.title}`}
                                className="absolute bottom-3 left-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#B91C3C] hover:bg-[#E11D48] text-white text-xs font-semibold shadow-lg cursor-pointer transition-colors active:scale-[0.98]"
                              >
                                <Play size={13} weight="fill" />
                                Play Trailer
                              </button>
                            )}
                          </>
                        )}
                      </div>

                      <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="text-xs text-[#A1A1AA] mb-1 truncate">
                            {[item.genre, item.director].filter(Boolean).join(" • ")}
                          </div>
                          <h3 className="text-lg font-bold tracking-tight text-[#F8FAFC] line-clamp-1">
                            {item.title}
                          </h3>
                          <p className="text-xs text-[#A1A1AA] leading-relaxed mt-2 line-clamp-3">
                            {item.overview || "Official iTunes feature release."}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
                          <span className="font-mono-telemetry text-[11px] text-[#868690]">
                            Apple iTunes API
                          </span>
                          {item.store_url && (
                            <a
                              href={item.store_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#F8FAFC] hover:text-[#E11D48] transition-colors"
                            >
                              Apple TV
                              <ArrowUpRight size={13} weight="bold" />
                            </a>
                          )}
                        </div>
                      </div>
                    </DoubleBezel>
                  );
                })}
              </div>
            )}
          </div>

          {/* IMDb Live Suggestion Results */}
          <div>
            <div className="flex items-baseline justify-between gap-4 mb-5">
              <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#F8FAFC]">
                IMDb Live Directory Matches
              </h2>
              <span className="font-mono-telemetry text-xs text-[#A1A1AA]">
                {data?.imdb_results.length ?? 0} verified titles
              </span>
            </div>

            {!data?.imdb_results.length ? (
              <DoubleBezel coreClassName="p-8 text-center text-sm text-[#A1A1AA]">
                No live IMDb directory matches found.
              </DoubleBezel>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {data.imdb_results.map((item) => (
                  <DoubleBezel key={item.imdb_id} interactive className="h-full" coreClassName="p-4 flex gap-3.5 items-center">
                    <div className="w-16 h-24 rounded-xl overflow-hidden bg-[#0A0A0E] border border-white/[0.1] shrink-0">
                      <PosterArtwork src={item.poster} title={item.title} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono-telemetry text-[11px] text-[#F59E0B] mb-0.5">
                        {item.year || "Feature"}
                      </div>
                      <h3 className="text-sm font-bold text-[#F8FAFC] line-clamp-1">{item.title}</h3>
                      <p className="text-xs text-[#A1A1AA] line-clamp-2 mt-1">
                        {item.stars || "IMDb Title"}
                      </p>
                      <a
                        href={item.imdb_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#E11D48] hover:text-[#F8FAFC] mt-2 transition-colors"
                      >
                        <FilmSlate size={13} />
                        IMDb Page
                        <ArrowUpRight size={12} weight="bold" />
                      </a>
                    </div>
                  </DoubleBezel>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
