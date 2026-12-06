import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import type { HealthResponse, MovieItem, SearchResponse, StudioTab, ImdbLiveItem } from "./types";
import { LandingHero, CollectionReveal } from "./components/LandingMotion";
import { InlineTrailer } from "./components/InlineTrailer";
import { FluidIslandNav } from "./components/FluidIslandNav";
import { PosterCollection } from "./components/PosterCollection";
import { PosterArtwork } from "./components/Primitives";
import { BentoSkeletonGrid } from "./components/BentoMovieGrid";
import { HeroTrailerReel } from "./components/HeroTrailerReel";

const DiscoverCatalogView = lazy(() => import("./components/DiscoverCatalogView").then(m => ({ default: m.DiscoverCatalogView })));
const LiveApiView = lazy(() => import("./components/LiveApiView").then(m => ({ default: m.LiveApiView })));
const MovieDetailModal = lazy(() => import("./components/MovieDetailModal").then(m => ({ default: m.MovieDetailModal })));
const WatchlistDrawer = lazy(() => import("./components/WatchlistDrawer").then(m => ({ default: m.WatchlistDrawer })));

export default function App() {
  const [trailerActive, setTrailerActive] = useState(false);
  const [popular, setPopular] = useState<MovieItem[]>([]);
  const [popularStatus, setPopularStatus] = useState("loading");
  const [tab, setTab] = useState<StudioTab>("semantic");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [genres, setGenres] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [rating, setRating] = useState(0);
  const [genre, setGenre] = useState("All Genres");
  const [era, setEra] = useState("all");
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [live, setLive] = useState<(ImdbLiveItem & {exact: boolean})[]>([]);
  const [liveStatus, setLiveStatus] = useState("idle");
  const [searchIntent, setSearchIntent] = useState<"auto" | "plot">("auto");
  const [submitted, setSubmitted] = useState("");
  const [applied, setApplied] = useState(false);
  const request = useRef(0);
  const [searchRun, setSearchRun] = useState(0);
  useEffect(() => {
    if (!searchRun) return;
    document.getElementById("search-results")?.scrollIntoView({behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block:"start"});
  }, [searchRun]);
  const input = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<MovieItem[]>(() => { try { return JSON.parse(localStorage.getItem("movie_finder_obsidian_watchlist_v2") || "[]"); } catch { return []; } });
  const [drawer, setDrawer] = useState(false);
  const [selection, setSelection] = useState<{movie: MovieItem; layoutKey: string} | null>(null);
  const [showAllPopular, setShowAllPopular] = useState(false);
  const ids = new Set(saved.map(m => m.movie_id));
  const count = Number(rating > 0) + Number(genre !== "All Genres") + Number(era !== "all");
  useEffect(() => { try { localStorage.setItem("movie_finder_obsidian_watchlist_v2", JSON.stringify(saved)); } catch {} }, [saved]);
  useEffect(() => { fetch("/api/health").then(r => r.json()).then(setHealth).catch(() => {}); fetch("/api/genres").then(r => r.json()).then(d => setGenres(d.genres || [])).catch(() => {}); }, []);
  useEffect(() => { const key = (e: KeyboardEvent) => { if(e.key === "Escape") { setSelection(null); setDrawer(false); } if(e.key === "/" && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLSelectElement) && !selection && !drawer) { e.preventDefault(); setTab("semantic"); requestAnimationFrame(() => input.current?.focus()); } }; window.addEventListener("keydown",key); return () => window.removeEventListener("keydown",key); }, [selection, drawer]);
  function toggle(movie: MovieItem) { setSaved(prev => prev.some(m => m.movie_id === movie.movie_id) ? prev.filter(m => m.movie_id !== movie.movie_id) : [movie,...prev]); }
  async function search(q = query, reset = false, intent: "auto" | "plot" = q.trim() === submitted ? searchIntent : "auto") {
    q = q.trim(); if(!q) return;
    const n = ++request.current;
    setSearchRun(n);
    const r = reset ? 0 : rating, g = reset ? "All Genres" : genre, e = reset ? "all" : era;
    setSubmitted(q); setApplied(r > 0 || g !== "All Genres" || e !== "all"); setLoading(true); setError(""); setLive([]); setSearchIntent(intent); setLiveStatus(intent === "plot" ? "idle" : "loading");
    if (intent !== "plot") fetch(`/api/titles/live?q=${encodeURIComponent(q)}`).then(async res => {
      if (res.status === 404) {
        const fallback = await fetch(`/api/live/search?q=${encodeURIComponent(q.slice(0,120))}`);
        if (!fallback.ok) throw Error("Live title service is unavailable. Restart the backend and retry.");
        const body = await fallback.json();
        return {results: (body.imdb_results || []).map((m: ImdbLiveItem) => ({...m, exact: m.title.toLowerCase().replace(/[^a-z0-9]/g, "") === q.toLowerCase().replace(/[^a-z0-9]/g, "")})), status: body.imdb_results?.length ? "ok" : "empty"};
      }
      if (!res.ok) throw Error(`Live title lookup failed (HTTP ${res.status}).`);
      return res.json();
    }).then(d => { if(n === request.current) { setLive(d.results || []); setLiveStatus(d.status === "ok" || d.status === "empty" ? (d.results?.length ? "ok" : "empty") : "unavailable"); } }).catch(() => { if(n === request.current) setLiveStatus("unavailable"); });
    try {
      const res = await fetch("/api/search", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({query:q,min_rating:r,genre:g,era:e,top_k:6})});
      const text = await res.text();
      let d: SearchResponse & {detail?: string} | null = null;
      if (text) { try { d = JSON.parse(text); } catch {} }
      if (!res.ok) throw Error(d?.detail || `Catalog search failed (HTTP ${res.status}). Please retry.`);
      if (!d) throw Error("Catalog search returned an empty response. Please retry.");
      if (n === request.current) setData(d);
    }
    catch(err) { if(n === request.current) setError(err instanceof Error ? err.message : "Search failed"); }
    finally { if(n === request.current) setLoading(false); }
  }
  function clear() { setRating(0); setGenre("All Genres"); setEra("all"); if(query.trim()) search(query,true); }
  function similar(m: MovieItem) { const q = `${m.overview || m.title}`.slice(0,500); setSelection(null); setDrawer(false); setTab("semantic"); setQuery(q); setRating(0); setGenre("All Genres"); setEra("all"); search(q,true,"plot"); }
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/discover?min_rating=0&genre=All%20Genres&sort=popular&limit=24", {signal:controller.signal})
      .then(res => {if(!res.ok) throw Error();return res.json();}).then(d => {setPopular(d.results);setPopularStatus("ok");}).catch(e => {if(e.name !== "AbortError") setPopularStatus("error");});
    return () => controller.abort();
  }, []);
  const exactLive = live.find(m => m.exact);
  const exactLocal = !loading && !error ? data?.results.find(m => m.source_stage === "exact_title") : undefined;
  const selectPoster = (movie: MovieItem) => setSelection({movie,layoutKey:`poster-${movie.movie_id}`});
  const gridProps = {watchlistIds:ids,onToggleWatchlist:toggle,onSelectMovie:(movie:MovieItem,layoutKey:string) => setSelection({movie,layoutKey}),onFindSimilar:similar};
  return <div id="top" className={`cinema-page ${submitted ? "has-results" : ""} ${tab === "semantic" ? "is-landing" : ""}`}>
    <div className="cinema-atmosphere" aria-hidden="true" />
    <FluidIslandNav activeTab={tab} onTabChange={setTab} health={health} backendError={!health} watchlistCount={saved.length} onOpenWatchlist={() => setDrawer(true)} />
    <main className="relative z-10 max-w-[1340px] mx-auto px-4 md:px-6 py-8">
      {tab === "semantic" && <section>
        <LandingHero results={Boolean(submitted)}>
    {tab === "semantic" && <HeroTrailerReel suspended={trailerActive} syncMovie={data?.results[0] ?? null} onInspect={async (id, title) => {
      const loaded = data?.results.find(m => m.movie_id === id);
      if (loaded) { setSelection({movie: loaded, layoutKey: `reel-${id}`}); return; }
      try {
        const res = await fetch(`/api/discover?min_rating=0&genre=All%20Genres&q=${encodeURIComponent(title)}&limit=24`);
        if (!res.ok) return;
        const json = await res.json();
        const movie = json.results.find((m: MovieItem) => m.movie_id === id);
        if (movie) setSelection({movie, layoutKey: `reel-${id}`});
      } catch {}
    }} />}
        <div className="hero-content">
        <p className="hero-eyebrow">A WORLD OF STORIES</p>
        <h1 className="hero-headline">Find the film <br/>on your mind.</h1>
        <p className="text-[#D4D4D8] mt-3 mb-6">Search a title, describe a scene, or tell us your mood.</p>
        <form onSubmit={e => { e.preventDefault(); search(); }} className="search-command">
          <label htmlFor="movie-query" className="sr-only">Movie title, plot, actor, or mood</label>
          <div className="command-row"><input ref={input} id="movie-query" required maxLength={500} value={query} onChange={e => setQuery(e.target.value)} placeholder="A movie title, a scene you remember..." className="movie-field flex-1 min-w-0" /><button className="search-button" type="submit" disabled={loading} aria-busy={loading}>{loading ? <><span className="btn-spinner" aria-hidden="true" /> Searching...</> : "Find movie"}</button></div>
          <div className="search-options"><button type="button" className="filter-trigger" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>Filters {count > 0 && <span>{count}</span>} <span aria-hidden="true">+</span></button><span>{count ? `${genre} · ${rating ? rating + "+ IMDb" : "Any rating"} · ${era}` : "No filters. Just what you are looking for."}</span>{count > 0 && <button type="button" className="underline" onClick={clear}>Clear</button>}</div>
          {open && <div id="filters" className="grid sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-white/10">
            <label>Minimum IMDb rating<select className="movie-field mt-2" value={rating} onChange={e => setRating(Number(e.target.value))}><option value={0}>Any rating (includes unrated)</option>{[5,6,7,8,9].map(r => <option key={r} value={r}>{r}+</option>)}</select></label>
            <label>Genre<select className="movie-field mt-2" value={genre} onChange={e => setGenre(e.target.value)}><option>All Genres</option>{genres.map(g => <option key={g}>{g}</option>)}</select></label>
            <label>Release era<select className="movie-field mt-2" value={era} onChange={e => setEra(e.target.value)}><option value="all">All years</option>{["2020s","2010s","2000s","classic"].map(e => <option key={e} value={e}>{e === "classic" ? "Before 2000" : e}</option>)}</select></label>
            <p className="text-sm text-[#A1A1AA] sm:col-span-3">Filters apply to catalog results. Live title suggestions remain available separately.</p>
            <button type="submit" disabled={loading} aria-busy={loading} onClick={() => setOpen(false)} className="search-button sm:col-span-3">{loading ? <><span className="btn-spinner" aria-hidden="true" /> Applying...</> : "Apply filters"}</button>
          </div>}
        </form>
        {!submitted && <div className="try-searches"><span>TRY A SCENE</span>{["dreams inside dreams","stranded alone on mars"].map(q => <button key={q} type="button" onClick={() => {setQuery(q);search(q,false,"plot");}}>{q} <span aria-hidden="true">↗</span></button>)}</div>}
        </div></LandingHero>
        {!submitted && <CollectionReveal>
          <div className="section-heading"><div><p className="section-kicker">THE COLLECTION</p><h2>Worth a watch.</h2><p>Popular films in our catalog. Find your next favorite.</p></div><button type="button" onClick={() => setTab("discover")}>Browse all movies ↗</button></div>
          {popularStatus === "loading" ? <div className="poster-collection" aria-label="Loading popular films">{Array.from({length:18},(_,i) => <div key={i} className="poster-skeleton-card"><div className="poster-skeleton-media skeleton-shimmer"/><div className="poster-skeleton-line skeleton-shimmer w-4/5"/><div className="poster-skeleton-line skeleton-shimmer w-1/2"/></div>)}</div> : popularStatus === "error" ? <p role="status">The collection could not load. <button type="button" className="underline" onClick={() => setTab("discover")}>Open Browse movies</button></p> : <>
            <PosterCollection movies={showAllPopular ? popular : popular.slice(0, 18)} saved={ids} onSave={toggle} onSelect={selectPoster}/>
            {popular.length > 18 && (
              <div className="collection-expand-row">
                <button
                  type="button"
                  onClick={() => setShowAllPopular(v => !v)}
                  className="collection-expand-btn"
                >
                  {showAllPopular ? "Show fewer films" : `Show all ${popular.length} films`}
                </button>
              </div>
            )}
          </>}
          <div className="section-heading mood-heading"><div><p className="section-kicker">FOLLOW THE FEELING</p><h2>What are you in the mood for?</h2></div></div>
          <div className="mood-grid">{[{title:"On the edge",detail:"One more twist. One more clue.",q:"suspense mystery unexpected twists"},{title:"Somewhere else",detail:"Worlds beyond the everyday.",q:"adventure journey fantastic worlds"},{title:"A little lighter",detail:"Good company. A better mood.",q:"uplifting warm funny friendship comedy"},{title:"Something human",detail:"Stories that stay with you.",q:"moving human relationships family drama"}].map((m,i) => <button type="button" className={`mood-card mood-${i}`} key={m.title} onClick={() => {setQuery(m.q);search(m.q,false,"plot");}}><span className="mood-number">0{i+1} /</span><strong>{m.title}</strong><span>{m.detail}</span><span className="mood-arrow" aria-hidden="true">↗</span></button>)}</div>
          {saved.length > 0 && <><div className="section-heading"><div><p className="section-kicker">FOR ANOTHER NIGHT</p><h2>Your watchlist.</h2></div><button type="button" onClick={() => setDrawer(true)}>See all saved films ↗</button></div><PosterCollection movies={saved.slice(0,6)} saved={ids} onSave={toggle} onSelect={selectPoster}/></>}
        </CollectionReveal>}

        {submitted && <div id="search-results" className="search-results-section"><p className="mb-6 text-[#D4D4D8] results-heading-enter">{loading ? <span className="loading-text-shimmer font-semibold">Searching catalog &amp; live titles for “{submitted}”...</span> : <>Results for <strong>“{submitted}”</strong></>}</p>
          {(exactLive || exactLocal) && <article className="exact-film">
            <div className="exact-poster"><PosterArtwork src={exactLive?.poster || exactLocal?.poster} title={exactLive?.title || exactLocal?.title || "Movie"}/></div>
            <div><p className="section-kicker">FOUND YOUR FILM / EXACT TITLE</p><h2>{exactLive?.title || exactLocal?.title}</h2><p className="exact-year">{exactLive?.year || exactLocal?.year || "Release date pending"}{exactLocal?.runtime ? ` · ${exactLocal.runtime} min` : ""}{exactLocal?.imdb_rating ? ` · ★ ${exactLocal.imdb_rating.toFixed(1)}` : ""}</p><p>{exactLocal?.overview || exactLive?.stars || "Full details available on IMDb."}</p><div className="exact-actions">{exactLocal && <><button className="search-button" type="button" onClick={() => selectPoster(exactLocal)}>Details & trailer</button><button className="prompt-chip" type="button" onClick={() => toggle(exactLocal)}>{ids.has(exactLocal.movie_id) ? "Saved" : "Save to watchlist"}</button></>}{exactLive && <a className="prompt-chip" href={exactLive.imdb_url} target="_blank" rel="noopener noreferrer">View on IMDb ↗</a>}</div>{!exactLocal && <p className="exact-note">Live IMDb title. Full metadata is not available in the local catalog.</p>}</div>
          <InlineTrailer key={`${exactLive?.imdb_id || exactLocal?.tconst}:${exactLive?.title || exactLocal?.title}:${exactLive?.year || exactLocal?.year}`} title={exactLive?.title || exactLocal?.title || ""} year={exactLive?.year || exactLocal?.year || null} imdbId={exactLive?.imdb_id || exactLocal?.tconst || ""} poster={exactLive?.poster || exactLocal?.poster} onActiveChange={setTrailerActive}/>
          </article>}
          {searchIntent !== "plot" && liveStatus !== "empty" && <section className="mb-8" aria-label="Live title matches" aria-live="polite"><h2 className="text-xl font-bold mb-2">{exactLive ? "More title suggestions" : "Live title matches"}</h2><p className="text-sm text-[#A1A1AA] mb-4">Current IMDb suggestions include films outside our catalog. Ratings and genres are unavailable here.{applied ? " Your filters apply only to the catalog below." : ""}</p>
            {liveStatus === "loading" && <div role="status" className="space-y-3"><p className="loading-text-shimmer text-sm font-medium">Checking current IMDb titles...</p><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{Array.from({length:3},(_,i) => <div key={i} className="live-card"><div className="w-16 h-24 rounded-lg skeleton-shimmer shrink-0"/><div className="flex-1 space-y-2.5 py-1"><div className="h-3 w-20 rounded-full skeleton-shimmer"/><div className="h-4 w-3/4 rounded-full skeleton-shimmer"/><div className="h-3 w-1/2 rounded-full skeleton-shimmer"/></div></div>)}</div></div>}{liveStatus === "unavailable" && <div role="status" className="live-lookup-notice"><span>Live title suggestions could not load. You can still explore the films below.</span><button type="button" onClick={() => search(submitted, false, "auto")}>Retry search</button></div>}{liveStatus === "ok" && !live.length && <p>No live title matches. Try the plot matches below.</p>}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{live.filter(m => !m.exact).map(m => <a className="live-card" key={m.imdb_id} href={m.imdb_url} target="_blank" rel="noopener noreferrer">{m.poster && <img src={m.poster} alt="" loading="lazy" className="w-16 h-24 object-cover rounded-lg" />}<div><span className="text-xs text-[#F59E0B]">{m.exact ? "Exact title / IMDb" : "IMDb suggestion"}</span><h3 className="font-bold">{m.title}</h3><p className="text-sm text-[#D4D4D8]">{m.year || "Release date pending"}</p><p className="text-xs text-[#A1A1AA] mt-1">{m.stars}</p><span className="text-xs underline">View on IMDb</span></div></a>)}</div>
          </section>}
          <h2 className="text-xl font-bold mb-4">{data?.results[0]?.source_stage === "exact_title" && !loading ? "From the catalog" : (exactLive ? "Related films from the catalog" : "Films matching your description")}</h2>
          {loading ? <BentoSkeletonGrid /> : error ? <div role="alert" className="search-panel"><p>{error}</p><button className="prompt-chip mt-3" onClick={() => search()}>Retry catalog search</button></div> : data?.results.length ? <PosterCollection movies={data.results} saved={ids} onSave={toggle} onSelect={selectPoster} /> : <div className="search-panel"><p>No catalog matches. Try another description or clear your filters.</p>{applied && <button className="prompt-chip mt-3" onClick={clear}>Clear filters</button>}</div>}
        </div>}
      </section>}
      {tab === "discover" && <Suspense fallback={<BentoSkeletonGrid count={6} />}><DiscoverCatalogView genres={genres} {...gridProps} /></Suspense>}
      {tab === "live" && <Suspense fallback={<BentoSkeletonGrid count={6} />}><LiveApiView /></Suspense>}
    </main>
    <Suspense fallback={null}>
      <MovieDetailModal selection={selection} isSaved={selection ? ids.has(selection.movie.movie_id) : false} onClose={() => setSelection(null)} onToggleWatchlist={toggle} onFindSimilar={similar} />
      <WatchlistDrawer open={drawer} movies={saved} onClose={() => setDrawer(false)} onSelectMovie={movie => {setDrawer(false);setSelection({movie,layoutKey:`saved-${movie.movie_id}`});}} onRemove={toggle} onClearAll={() => setSaved([])} onFindSimilar={similar} />
    </Suspense>
    <footer className="cinema-footer"><strong>Movie Finder<span>.</span></strong><p>Find a story worth watching.</p><a href="#top">Back to top ↑</a></footer>
  </div>;
}
