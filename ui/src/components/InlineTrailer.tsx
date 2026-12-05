import React, { useEffect, useRef, useState } from "react";
import { Play, ArrowUpRight, X } from "@phosphor-icons/react";

type Trailer = {kind:"youtube" | "video";url:string;sourceUrl:string;label:string;publisher:string};
type OfficialTrailer = {imdb_id:string;title:string;year:number;video_id:string;label:string;publisher:string;source_url:string};
const normalize = (text:string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const safeHttps = (value:unknown) => typeof value === "string" && value.startsWith("https://") ? value : "";

export function InlineTrailer({title,year,imdbId,poster,onActiveChange}: {
 title:string;year:number|null;imdbId:string;poster?:string;onActiveChange:(playing:boolean)=>void;
}) {
 const playerRef = useRef<HTMLElement>(null);
 const playButtonRef = useRef<HTMLButtonElement>(null);
 const [trailer,setTrailer] = useState<Trailer|null>(null);
 const [status,setStatus] = useState<"loading"|"ready"|"empty"|"error">("loading");
 const [active,setActive] = useState(false);
 const [retry,setRetry] = useState(0);
 const [playbackError,setPlaybackError] = useState(false);
 useEffect(() => {
  const controller = new AbortController();
  setTrailer(null);setStatus("loading");setActive(false);setPlaybackError(false);onActiveChange(false);
  (async () => {
   try {
    const registryResponse = await fetch("/official-trailers.json",{signal:controller.signal});
    if(registryResponse.ok) {
     const registry:OfficialTrailer[] = await registryResponse.json();
     const official = registry.find(item => normalize(item.title) === normalize(title) && (!year || item.year === year) && (!imdbId || item.imdb_id === imdbId));
     if(official && /^[A-Za-z0-9_-]{11}$/.test(official.video_id)) {
      if(!controller.signal.aborted) {setTrailer({kind:"youtube",url:official.video_id,sourceUrl:`https://www.youtube.com/watch?v=${official.video_id}`,label:official.label,publisher:official.publisher});setStatus("ready");}
      return;
     }
    }
   } catch(error) {if(controller.signal.aborted) return;}
   try {
    const response = await fetch(`/api/live/search?q=${encodeURIComponent(title.slice(0,120))}`,{signal:controller.signal});
    if(!response.ok) throw Error();
    const body = await response.json();
    const match = (body.itunes_results || []).find((item:{title:string;year:number|null;preview_url:string}) => normalize(item.title) === normalize(title) && (!year || item.year === year) && safeHttps(item.preview_url));
    if(controller.signal.aborted) return;
    if(match) {setTrailer({kind:"video",url:match.preview_url,sourceUrl:safeHttps(match.store_url),label:"Trailer preview",publisher:"Apple Movies"});setStatus("ready");}
    else setStatus("empty");
   } catch(error) {if(!controller.signal.aborted) setStatus("error");}
  })();
  return () => {controller.abort();onActiveChange(false);};
 },[title,year,imdbId,retry,onActiveChange]);
 function stop() {setActive(false);setPlaybackError(false);onActiveChange(false);requestAnimationFrame(() => playButtonRef.current?.focus());}
 useEffect(() => {
  if(!active) return;
  playerRef.current?.closest("article")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  const escape = (event:KeyboardEvent) => {if(event.key === "Escape" && !document.fullscreenElement) stop();};
  document.addEventListener("keydown",escape);
  return () => document.removeEventListener("keydown",escape);
 },[active]);
 return <section ref={playerRef} className={`inline-trailer ${active ? "is-expanded" : ""}`} aria-label={`Trailer for ${title}`}>
  <div className="trailer-topline"><span>{trailer?.label || "TRAILER / TEASER"}</span>{active && <div className="trailer-overlay-actions">{trailer?.sourceUrl && <a href={trailer.sourceUrl} target="_blank" rel="noopener noreferrer">Watch at source <ArrowUpRight size={12}/></a>}<button type="button" onClick={stop} aria-label="Close trailer player"><X size={15}/> Close</button></div>}</div>
  <div className="trailer-screen">
   {status === "loading" && <div role="status" className="trailer-placeholder"><span className="trailer-spinner"/><span className="loading-text-shimmer font-medium">Finding an available trailer...</span></div>}
   {(status === "empty" || status === "error") && <div className="trailer-placeholder" role="status"><Play size={28}/><strong>{status === "error" ? "Trailer lookup could not load" : "No playable trailer found yet"}</strong><span>{status === "error" ? "You can retry without changing your search." : "Availability depends on the film and video provider."}</span><button type="button" className="prompt-chip" onClick={() => setRetry(v=>v+1)}>Check again</button></div>}
   {trailer && !active && <button ref={playButtonRef} type="button" className="trailer-play" onClick={() => {setActive(true);setPlaybackError(false);onActiveChange(true);}} aria-label={`Play trailer for ${title}`}>
    {poster && <img src={poster} alt="" className="trailer-poster-backdrop"/>}<span className="trailer-play-icon"><Play size={28} weight="fill"/></span><strong>Play trailer</strong><small>{trailer.publisher}</small>
   </button>}
   {trailer && active && trailer.kind === "youtube" && <iframe title={`${title} - ${trailer.label}`} src={`https://www.youtube-nocookie.com/embed/${trailer.url}?autoplay=1&playsinline=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>}
   {trailer && active && trailer.kind === "video" && !playbackError && <video key={trailer.url} src={trailer.url} controls autoPlay playsInline preload="metadata" onPlay={() => onActiveChange(true)} onPause={() => onActiveChange(false)} onEnded={stop} onError={() => {setPlaybackError(true);onActiveChange(false);}}/>}
   {playbackError && <div className="trailer-placeholder" role="status"><strong>This preview could not play here.</strong><span>Try the source link in the player header.</span></div>}
  </div>
  {trailer && <div className="trailer-source"><span>{trailer.publisher}</span>{trailer.sourceUrl && <a href={trailer.sourceUrl} target="_blank" rel="noopener noreferrer">Watch at source <ArrowUpRight size={12}/></a>}</div>}
  {active && trailer?.kind === "youtube" && <p className="trailer-playback-note">If playback is restricted, use the source link above.</p>}
 </section>;
}
