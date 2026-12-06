import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Broadcast,
  FilmSlate,
  MagnifyingGlass,
  Play,
} from "@phosphor-icons/react";
import type { ItunesLiveItem, LiveSearchResponse } from "../types";
import { PosterArtwork } from "./Primitives";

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
  const [spotlightId, setSpotlightId] = useState<number | null>(null);
  const [autoplaySpotlight, setAutoplaySpotlight] = useState(false);
  const spotlightRef = useRef<HTMLDivElement>(null);

  const runLiveQuery = useCallback(
    async (overrideTerm?: string) => {
      const q = (overrideTerm ?? term).trim();
      if (!q) return;
      setLoading(true);
      setError(null);
      setAutoplaySpotlight(false);

      try {
        const res = await fetch(`/api/live/search?q=${encodeURIComponent(q)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as LiveSearchResponse;
        setData(json);
        const firstPlayable =
          json.itunes_results.find((item) => Boolean(item.preview_url)) ??
          json.itunes_results[0] ??
          null;
        setSpotlightId(firstPlayable ? firstPlayable.track_id : null);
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

  const spotlightItem: ItunesLiveItem | null =
    data?.itunes_results.find((item) => item.track_id === spotlightId) ??
    data?.itunes_results[0] ??
    null;

  const spotlightImdb = !spotlightItem ? (data?.imdb_results[0] ?? null) : null;

  function selectTrailer(item: ItunesLiveItem) {
    setSpotlightId(item.track_id);
    setAutoplaySpotlight(Boolean(item.preview_url));
    spotlightRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <section aria-labelledby="live-heading" className="discovery-content">
      <div className="editorial-tab-hero">
        <p className="section-kicker">LIVE TRAILERS</p>
        <h1 id="live-heading">
          Watch trailers &amp; live cinema releases.
        </h1>
        <p>
          Stream official Apple iTunes previews and browse live IMDb directory matches for any title or franchise.
        </p>
      </div>

      {/* Unified Obsidian Search Command Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runLiveQuery();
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
              id="live-query-input"
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search live iTunes trailers & IMDb releases..."
              required
              className="movie-field w-full pl-10"
              aria-label="Search live iTunes trailers and IMDb releases"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="search-button inline-flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="btn-spinner" aria-hidden="true" />
            ) : (
              <Broadcast size={15} weight="bold" />
            )}
            <span>{loading ? "Fetching..." : "Find trailers"}</span>
          </button>
        </div>

        <div className="try-searches">
          <span>POPULAR STREAMS</span>
          {LIVE_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setTerm(s);
                runLiveQuery(s);
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </form>

      {loading ? (
        <div className="space-y-10 mt-8" aria-label="Loading live trailers">
          <div className="trailer-spotlight-skeleton skeleton-shimmer" />
          <div className="trailer-stream-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="poster-skeleton-card">
                <div className="h-44 rounded-xl skeleton-shimmer border border-white/[0.08]" />
                <div className="poster-skeleton-line skeleton-shimmer w-3/4" />
                <div className="poster-skeleton-line skeleton-shimmer w-1/2" />
              </div>
            ))}
          </div>
        </div>
      ) : error ? (
        <div className="live-lookup-notice mt-8" role="alert">
          <span>Could not load live trailers ({error}).</span>
          <button type="button" onClick={() => runLiveQuery()}>
            Retry
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-14">
          {/* Featured Widescreen Trailer Spotlight */}
          {spotlightItem ? (
            <div ref={spotlightRef} className="trailer-spotlight">
              <div className="trailer-spotlight-player">
                <div className="trailer-screen">
                  {spotlightItem.preview_url && autoplaySpotlight ? (
                    <video
                      key={spotlightItem.track_id}
                      src={spotlightItem.preview_url}
                      controls
                      autoPlay
                      playsInline
                    />
                  ) : (
                    <button
                      type="button"
                      className="trailer-play"
                      onClick={() => {
                        if (spotlightItem.preview_url) setAutoplaySpotlight(true);
                      }}
                      disabled={!spotlightItem.preview_url}
                      aria-label={`Play trailer for ${spotlightItem.title}`}
                    >
                      {spotlightItem.poster && (
                        <img
                          src={spotlightItem.poster}
                          alt=""
                          className="trailer-poster-backdrop"
                        />
                      )}
                      {spotlightItem.preview_url ? (
                        <>
                          <span className="trailer-play-icon">
                            <Play size={24} weight="fill" />
                          </span>
                          <strong>Play official preview</strong>
                          <small>Apple iTunes HD stream</small>
                        </>
                      ) : (
                        <div className="trailer-placeholder">
                          <strong>No preview stream available</strong>
                          <span>Open the Apple TV store link for release details.</span>
                        </div>
                      )}
                    </button>
                  )}
                </div>
              </div>

              <div className="trailer-spotlight-info">
                <p className="section-kicker">FEATURED TRAILER</p>
                <h2>{spotlightItem.title}</h2>
                <p className="trailer-spotlight-meta">
                  {[spotlightItem.year, spotlightItem.genre, spotlightItem.content_rating]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {spotlightItem.director && (
                  <p className="trailer-spotlight-director">
                    Directed by <span>{spotlightItem.director}</span>
                  </p>
                )}
                <p className="trailer-spotlight-overview">
                  {spotlightItem.overview || "Official Apple iTunes feature release."}
                </p>
                <div className="trailer-spotlight-actions">
                  {spotlightItem.preview_url && !autoplaySpotlight && (
                    <button
                      type="button"
                      onClick={() => setAutoplaySpotlight(true)}
                      className="search-button inline-flex items-center gap-2"
                    >
                      <Play size={14} weight="fill" />
                      Watch preview
                    </button>
                  )}
                  {spotlightItem.store_url && (
                    <a
                      href={spotlightItem.store_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="trailer-store-link"
                    >
                      Open on Apple TV
                      <ArrowUpRight size={14} weight="bold" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ) : spotlightImdb && (
            <div ref={spotlightRef} className="trailer-spotlight">
              <div className="trailer-spotlight-player">
                <div className="trailer-screen">
                  <div className="trailer-play">
                    {spotlightImdb.poster && (
                      <img
                        src={spotlightImdb.poster}
                        alt=""
                        className="trailer-poster-backdrop"
                      />
                    )}
                    <div className="trailer-placeholder">
                      <strong>Live iTunes stream unavailable</strong>
                      <span>Apple iTunes returned no preview stream on this network. View release details on IMDb.</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="trailer-spotlight-info">
                <p className="section-kicker">LIVE RELEASE SPOTLIGHT</p>
                <h2>{spotlightImdb.title}</h2>
                <p className="trailer-spotlight-meta">
                  {[spotlightImdb.year, "IMDb Live Directory"].filter(Boolean).join(" · ")}
                </p>
                {spotlightImdb.stars && (
                  <p className="trailer-spotlight-director">
                    Featuring <span>{spotlightImdb.stars}</span>
                  </p>
                )}
                <div className="trailer-spotlight-actions">
                  <a
                    href={spotlightImdb.imdb_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="trailer-store-link"
                  >
                    Open IMDb Page
                    <ArrowUpRight size={14} weight="bold" />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* iTunes Playable Trailer Stream Grid */}
          <div>
            <div className="section-heading">
              <div>
                <p className="section-kicker">ITUNES PREVIEW STREAMS</p>
                <h2>All trailer matches</h2>
              </div>
              <span className="font-mono-telemetry text-xs text-[#a1a1aa]">
                {data?.itunes_results.length ?? 0} live streams
              </span>
            </div>

            {!data?.itunes_results.length ? (
              <div className="live-lookup-notice" role="status">
                <span>No live iTunes trailer streams matched &ldquo;{data?.query}&rdquo;.</span>
              </div>
            ) : (
              <div className="trailer-stream-grid">
                {data.itunes_results.map((item) => {
                  const isSpotlit = spotlightItem?.track_id === item.track_id;
                  return (
                    <article
                      key={item.track_id}
                      className={`trailer-stream-card ${isSpotlit ? "is-active" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => selectTrailer(item)}
                        className="trailer-stream-thumb"
                        aria-label={`Load ${item.title} trailer in spotlight player`}
                      >
                        <PosterArtwork src={item.poster} title={item.title} />
                        <span className="trailer-stream-scrim" aria-hidden="true" />
                        <span className="trailer-stream-badges">
                          {item.year && <span>{item.year}</span>}
                          {item.content_rating && <span>{item.content_rating}</span>}
                        </span>
                        {item.preview_url && (
                          <span className="trailer-stream-play">
                            <Play size={14} weight="fill" />
                            {isSpotlit ? "In Spotlight" : "Play"}
                          </span>
                        )}
                      </button>

                      <div className="trailer-stream-body">
                        <p className="trailer-stream-sub">
                          {[item.genre, item.director].filter(Boolean).join(" • ") || "Feature film"}
                        </p>
                        <h3>{item.title}</h3>
                        <p className="trailer-stream-desc">
                          {item.overview || "Official iTunes feature release."}
                        </p>
                        <div className="trailer-stream-foot">
                          <button
                            type="button"
                            onClick={() => selectTrailer(item)}
                            className="text-xs font-semibold text-[#fb7185] hover:text-white cursor-pointer transition-colors"
                          >
                            {isSpotlit ? "Selected" : "Load trailer"}
                          </button>
                          {item.store_url && (
                            <a
                              href={item.store_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#d4d4d8] hover:text-white transition-colors"
                            >
                              Apple TV
                              <ArrowUpRight size={12} weight="bold" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* IMDb Live Directory Matches */}
          <div>
            <div className="section-heading">
              <div>
                <p className="section-kicker">IMDB LIVE DIRECTORY</p>
                <h2>Verified release matches</h2>
              </div>
              <span className="font-mono-telemetry text-xs text-[#a1a1aa]">
                {data?.imdb_results.length ?? 0} verified titles
              </span>
            </div>

            {!data?.imdb_results.length ? (
              <div className="live-lookup-notice" role="status">
                <span>No live IMDb directory matches found.</span>
              </div>
            ) : (
              <div className="imdb-directory-grid">
                {data.imdb_results.map((item) => (
                  <article key={item.imdb_id} className="imdb-directory-card">
                    <div className="imdb-directory-poster">
                      {item.poster ? (
                        <PosterArtwork src={item.poster} title={item.title} />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-[#52525b]" aria-label="No poster">
                          <FilmSlate size={22} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono-telemetry text-[11px] text-[#e5c184] mb-0.5">
                        {item.year || "Feature"}
                      </div>
                      <h3 className="text-sm font-semibold text-[#f8fafc] line-clamp-1">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#a1a1aa] line-clamp-2 mt-1">
                        {item.stars || "IMDb Title"}
                      </p>
                      <a
                        href={item.imdb_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#fb7185] hover:text-[#f8fafc] mt-2 transition-colors"
                      >
                        <FilmSlate size={13} />
                        IMDb Page
                        <ArrowUpRight size={12} weight="bold" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
