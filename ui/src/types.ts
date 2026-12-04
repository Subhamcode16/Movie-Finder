export interface MovieItem {
  movie_id: number;
  tconst: string;
  title: string;
  year: number | null;
  runtime: number;
  genres: string;
  imdb_rating: number;
  num_votes: number;
  poster: string;
  backdrop: string;
  tagline: string;
  overview: string;
  directors: string;
  writers: string;
  cast_members: string;
  keywords: string;
  similarity_score?: number | null;
  source_stage?: string;
}

export interface SearchResponse {
  query: string;
  min_rating: number;
  genre: string;
  era: string;
  total_matching_filters: number;
  latency_ms: number;
  results: MovieItem[];
}

export interface DiscoverResponse {
  total: number;
  page: number;
  limit: number;
  results: MovieItem[];
}

export interface HealthResponse {
  status: string;
  vector_db: string;
  embedding_model: string;
  total_movies: number;
  neural_indexed_movies: number;
  live_apis: string[];
}

export interface GenresResponse {
  genres: string[];
  min_rating: number;
  max_rating: number;
  total_movies: number;
  neural_indexed_movies: number;
}

export interface ItunesLiveItem {
  track_id: number;
  title: string;
  year: number | null;
  genre: string;
  director: string;
  overview: string;
  poster: string;
  preview_url: string;
  content_rating: string;
  store_url: string;
  source: string;
}

export interface ImdbLiveItem {
  imdb_id: string;
  title: string;
  year: number | null;
  stars: string;
  poster: string;
  imdb_url: string;
  source: string;
}

export interface LiveSearchResponse {
  query: string;
  imdb_results: ImdbLiveItem[];
  itunes_results: ItunesLiveItem[];
}

export interface EnrichResponse {
  movie_id: number;
  wiki_summary: string;
  wiki_url: string;
  trailer_url: string;
  itunes_url: string;
}

export interface FeaturedTrailerItem {
  movie_id: number;
  title: string;
  year: number | null;
  imdb_rating: number;
  backdrop: string;
  trailer_url: string;
}

export interface FeaturedTrailersResponse {
  items: FeaturedTrailerItem[];
}

export type StudioTab = "semantic" | "discover" | "live";
