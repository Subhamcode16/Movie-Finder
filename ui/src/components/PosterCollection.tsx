import React from "react";
import { BookmarkSimple, ArrowUpRight } from "@phosphor-icons/react";
import type { MovieItem } from "../types";
import { PosterArtwork } from "./Primitives";

export function PosterCollection({movies,saved,onSave,onSelect}: {movies: MovieItem[];saved:Set<number>;onSave:(m:MovieItem)=>void;onSelect:(m:MovieItem)=>void}) {
 return <div className="poster-collection">{movies.map(movie => <article key={movie.movie_id} className="poster-card">
  <div className="poster-image"><button className="poster-open" type="button" onClick={() => onSelect(movie)} aria-label={`View ${movie.title}`}><PosterArtwork src={movie.poster} title={movie.title}/><span className="poster-reveal">View details <ArrowUpRight size={16}/></span></button>
   <button type="button" className={`poster-save ${saved.has(movie.movie_id) ? "saved" : ""}`} onClick={() => onSave(movie)} aria-label={`${saved.has(movie.movie_id) ? "Remove" : "Save"} ${movie.title} ${saved.has(movie.movie_id) ? "from" : "to"} watchlist`}><BookmarkSimple size={18} weight={saved.has(movie.movie_id) ? "fill" : "regular"}/></button>
  </div><button type="button" onClick={() => onSelect(movie)} className="poster-title">{movie.title}</button><div className="poster-meta"><span>{movie.year || "Year unavailable"}</span><span>{movie.imdb_rating > 0 ? `★ ${movie.imdb_rating.toFixed(1)}` : "Unrated"}</span></div>
 </article>)}</div>;
}
