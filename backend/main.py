"""FastAPI backend integrating ChromaDB, TF-IDF 52k+ ML search, SQLite catalog, and live movie APIs."""

from __future__ import annotations

import json
import os
import re
import sqlite3
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any
from urllib.parse import quote

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
import joblib
import numpy as np
import requests
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from backend.data_prep import (
    CHROMA_DIR,
    COLLECTION_NAME,
    SQLITE_PATH,
    SUMMARY_PATH,
    TFIDF_PATH,
    build_all_indexes,
)

os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FRONTEND_DIR = PROJECT_ROOT / "frontend"
HTTP_HEADERS = {"User-Agent": "MovieFinderML/2.0 (Educational Semantic Search App)"}


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=500)
    min_rating: float = Field(0.0, ge=0.0, le=10.0)
    genre: str = Field("All Genres")
    era: str = Field("all")
    top_k: int = Field(6, ge=1, le=12)


class MovieResult(BaseModel):
    movie_id: int
    tconst: str
    title: str
    year: int | None
    runtime: int
    genres: str
    imdb_rating: float
    num_votes: int
    poster: str
    backdrop: str
    tagline: str
    overview: str
    directors: str
    writers: str
    cast_members: str
    keywords: str
    similarity_score: float | None = None
    source_stage: str = "hybrid"


class SearchResponse(BaseModel):
    query: str
    min_rating: float
    genre: str
    era: str
    total_matching_filters: int
    latency_ms: float
    results: list[MovieResult]


class AppState:
    collection: Any = None
    embedding_fn: Any = None
    vectorizer: Any = None
    tfidf_matrix: Any = None
    id_to_row: dict[int, int] = {}
    summary: dict[str, Any] = {}


state = AppState()


def _get_db_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(SQLITE_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA query_only = ON")
    return conn


LOW_MEMORY_MODE = (
    os.getenv("DISABLE_NEURAL_EMBEDDINGS", "").lower() in {"1", "true", "yes"}
    or bool(os.getenv("RENDER"))
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Ensure indexes exist and load ChromaDB + TF-IDF models into memory."""
    summary = build_all_indexes(force_rebuild=False)

    if not LOW_MEMORY_MODE:
        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        embedding_fn = DefaultEmbeddingFunction()
        state.embedding_fn = embedding_fn
        state.collection = client.get_collection(
            name=COLLECTION_NAME,
            embedding_function=embedding_fn,
        )

    bundle = joblib.load(TFIDF_PATH)
    state.vectorizer = bundle["vectorizer"]
    state.tfidf_matrix = bundle["matrix"]
    state.id_to_row = {int(mid): idx for idx, mid in enumerate(bundle["movie_ids"])}

    if SUMMARY_PATH.exists():
        state.summary = json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))
    else:
        state.summary = summary

    yield


app = FastAPI(
    title="Movie Finder Pro â€” Hybrid ML & Live API",
    description="52,900+ movie semantic search powered by ChromaDB, TF-IDF neural reranking, and live APIs.",
    version="2.0.0",
    lifespan=lifespan,
)

_DEFAULT_ORIGINS = [
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
]
_allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if o.strip()
] or _DEFAULT_ORIGINS

app.add_middleware(GZipMiddleware, minimum_size=500)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)

_rate_buckets: dict[str, list[float]] = defaultdict(list)
_RATE_LIMITED_PATHS = {"/api/search", "/api/live/search", "/api/titles/live"}
_RATE_LIMIT_MAX = 60
_RATE_LIMIT_WINDOW_S = 60.0


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    path = request.url.path
    client_host = request.client.host if request.client else "unknown"
    if path in _RATE_LIMITED_PATHS and client_host != "testclient":
        now = time.time()
        bucket = [t for t in _rate_buckets[f"{client_host}:{path}"] if now - t < _RATE_LIMIT_WINDOW_S]
        if len(bucket) >= _RATE_LIMIT_MAX:
            return JSONResponse(status_code=429, content={"detail": "Too many requests. Please wait a moment."})
        bucket.append(now)
        _rate_buckets[f"{client_host}:{path}"] = bucket

    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response


def _era_bounds(era: str) -> tuple[int | None, int | None]:
    cleaned = (era or "all").strip().lower()
    if cleaned == "2020s":
        return 2020, 2030
    if cleaned == "2010s":
        return 2010, 2019
    if cleaned == "2000s":
        return 2000, 2009
    if cleaned == "classic":
        return 1900, 1999
    return None, None


def _build_sql_filters(
    min_rating: float,
    genre: str,
    era: str,
    title_query: str = "",
) -> tuple[str, str, list[Any]]:
    joins = ""
    conditions = ["m.imdb_rating >= ?"]
    params: list[Any] = [float(min_rating)]

    cleaned_genre = (genre or "").strip()
    if cleaned_genre and cleaned_genre.lower() not in {"all", "all genres"}:
        joins = "INNER JOIN movie_genres mg ON mg.movie_id = m.movie_id"
        conditions.append("mg.genre = ?")
        params.append(cleaned_genre)

    min_y, max_y = _era_bounds(era)
    if min_y is not None and max_y is not None:
        conditions.append("m.year BETWEEN ? AND ?")
        params.extend([min_y, max_y])

    cleaned_q = (title_query or "").strip()
    if cleaned_q:
        like_term = f"%{cleaned_q}%"
        conditions.append(
            "(m.title LIKE ? OR m.directors LIKE ? OR m.cast_members LIKE ? OR m.keywords LIKE ?)"
        )
        params.extend([like_term, like_term, like_term, like_term])

    where_sql = " AND ".join(conditions)
    return joins, where_sql, params


def _build_chroma_where(min_rating: float, genre: str, era: str) -> dict[str, Any]:
    clauses: list[dict[str, Any]] = [{"imdb_rating": {"$gte": float(min_rating)}}]

    cleaned_genre = (genre or "").strip()
    if cleaned_genre and cleaned_genre.lower() not in {"all", "all genres"}:
        clauses.append({f"genre_{cleaned_genre}": {"$eq": True}})

    min_y, max_y = _era_bounds(era)
    if min_y is not None and max_y is not None:
        clauses.append({"year": {"$gte": min_y}})
        clauses.append({"year": {"$lte": max_y}})

    if len(clauses) == 1:
        return clauses[0]
    return {"$and": clauses}


def _row_to_movie_result(
    row: sqlite3.Row,
    similarity_score: float | None = None,
    source_stage: str = "catalog",
) -> MovieResult:
    return MovieResult(
        movie_id=int(row["movie_id"]),
        tconst=row["tconst"] or "",
        title=row["title"],
        year=row["year"],
        runtime=int(row["runtime"] or 0),
        genres=row["genres"],
        imdb_rating=float(row["imdb_rating"]),
        num_votes=int(row["num_votes"]),
        poster=row["poster"] or "",
        backdrop=row["backdrop"] or "",
        tagline=row["tagline"] or "",
        overview=row["overview"],
        directors=row["directors"] or "",
        writers=row["writers"] or "",
        cast_members=row["cast_members"] or "",
        keywords=row["keywords"] or "",
        similarity_score=similarity_score,
        source_stage=source_stage,
    )


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    """Return backend, catalog, and vector database status."""
    chroma_count = state.collection.count() if state.collection is not None else 0
    return {
        "status": "ok",
        "vector_db": "ChromaDB + Hybrid 52k ML",
        "embedding_model": state.summary.get(
            "embedding_model", "all-MiniLM-L6-v2 + TF-IDF Hybrid ML"
        ),
        "total_movies": state.summary.get("total_movies", 0),
        "neural_indexed_movies": chroma_count,
        "live_apis": ["IMDb Suggestion API", "iTunes Movie API", "Wikipedia REST API"],
    }


@app.get("/api/genres")
def list_genres() -> dict[str, Any]:
    """Return available genres and rating/year bounds."""
    return {
        "genres": state.summary.get("genres", []),
        "min_rating": state.summary.get("min_rating", 0.0),
        "max_rating": state.summary.get("max_rating", 10.0),
        "total_movies": state.summary.get("total_movies", 0),
        "neural_indexed_movies": state.summary.get("neural_indexed_movies", 0),
    }


def _normalize_title(value: str) -> str:
    import unicodedata
    value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", value.lower())


_live_title_cache: dict[str, tuple[float, dict[str, Any]]] = {}


@app.get("/api/titles/live")
def live_title_search(q: str = Query(..., min_length=1, max_length=500)) -> dict[str, Any]:
    """Fast independent title lookup, including films absent from the local snapshot."""
    term = q.strip()
    if not term:
        raise HTTPException(status_code=400, detail="Enter a movie title.")
    cached = _live_title_cache.get(term.lower())
    if cached and cached[0] > time.monotonic():
        return cached[1]
    slug = re.sub(r"[^a-z0-9_]+", "_", term.lower()).strip("_") or "movie"
    try:
        response = requests.get(
            f"https://v3.sg.media-imdb.com/suggestion/{slug[0]}/{quote(slug)}.json",
            headers=HTTP_HEADERS, timeout=4,
        )
        response.raise_for_status()
        items = []
        for entry in response.json().get("d", []):
            if entry.get("qid") not in {"movie", "tvMovie"} and entry.get("q") not in {"feature", "TV movie"}:
                continue
            mid = entry.get("id", "")
            if not re.fullmatch(r"tt[0-9]+", mid):
                continue
            items.append({"imdb_id": mid, "title": entry.get("l", ""), "year": entry.get("y"),
                          "stars": entry.get("s", ""), "poster": (entry.get("i") or {}).get("imageUrl", ""),
                          "imdb_url": f"https://www.imdb.com/title/{mid}/",
                          "exact": _normalize_title(entry.get("l", "")) == _normalize_title(term)})
        items.sort(key=lambda item: not item["exact"])
        result = {"results": items, "status": "ok"}
        if len(_live_title_cache) >= 128:
            _live_title_cache.pop(next(iter(_live_title_cache)))
        _live_title_cache[term.lower()] = (time.monotonic() + 300, result)
        return result
    except requests.ConnectionError:
        return {"results": [], "status": "unavailable", "message": "The server cannot connect to IMDb. Check its internet connection or DNS settings, then retry."}
    except requests.Timeout:
        return {"results": [], "status": "unavailable", "message": "IMDb title lookup timed out. Please retry."}
    except (requests.RequestException, ValueError, TypeError, AttributeError):
        return {"results": [], "status": "unavailable", "message": "IMDb title lookup returned an error. Please retry shortly."}


@app.post("/api/search", response_model=SearchResponse)
def search_movies(payload: SearchRequest) -> SearchResponse:
    """Run two-stage ML retrieval (52k TF-IDF + ChromaDB neural) with neural reranking."""
    query_text = payload.query.strip()
    if not query_text:
        raise HTTPException(status_code=400, detail="Query description cannot be empty.")

    started = time.perf_counter()
    joins, where_sql, params = _build_sql_filters(
        payload.min_rating, payload.genre, payload.era
    )

    conn = _get_db_connection()
    try:
        filtered_rows = conn.execute(
            f"SELECT m.movie_id FROM movies m {joins} WHERE {where_sql}",
            params,
        ).fetchall()
        filtered_ids = [int(r["movie_id"]) for r in filtered_rows]
        matching_count = len(filtered_ids)

        if matching_count == 0:
            elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
            return SearchResponse(
                query=query_text,
                min_rating=payload.min_rating,
                genre=payload.genre,
                era=payload.era,
                total_matching_filters=0,
                latency_ms=elapsed_ms,
                results=[],
            )

        # Title lookup runs before neural retrieval; punctuation does not affect identity.
        normalized = _normalize_title(query_text)
        title_rows = conn.execute(
            f"SELECT m.* FROM movies m {joins} WHERE {where_sql} ORDER BY m.num_votes DESC", params
        ).fetchall()
        title_matches = [r for r in title_rows if _normalize_title(r["title"]) == normalized]
        if title_matches:
            return SearchResponse(
                query=query_text, min_rating=payload.min_rating, genre=payload.genre,
                era=payload.era, total_matching_filters=matching_count,
                latency_ms=round((time.perf_counter() - started) * 1000, 2),
                results=[_row_to_movie_result(r, source_stage="exact_title") for r in title_matches[:payload.top_k]],
            )
        if state.vectorizer is None or (not LOW_MEMORY_MODE and state.collection is None):
            raise HTTPException(status_code=503, detail="Plot search is warming up. Please retry.")

        # Stage 1: TF-IDF sparse cosine similarity across the entire filtered 52k pool.
        indexed_ids = [mid for mid in filtered_ids if mid in state.id_to_row]
        row_indices = [state.id_to_row[mid] for mid in indexed_ids]
        stage1_ids: list[int] = []
        stage1_scores: dict[int, float] = {}
        if row_indices:
            q_vec = state.vectorizer.transform([query_text])
            sub_mat = state.tfidf_matrix[row_indices]
            scores = np.asarray((sub_mat @ q_vec.T).toarray()).ravel()
            top_k_idx = np.argsort(scores)[::-1][:28]
            for pos in top_k_idx:
                if scores[pos] > 0:
                    mid = indexed_ids[int(pos)]
                    stage1_ids.append(mid)
                    stage1_scores[mid] = float(scores[pos])

        # Stage 2: ChromaDB dense neural embedding search across top 2,500 movies.
        stage2_scores: dict[int, float] = {}
        if state.collection is not None:
            chroma_where = _build_chroma_where(payload.min_rating, payload.genre, payload.era)
            try:
                total_chroma = state.collection.count()
                if total_chroma > 0:
                    chroma_res = state.collection.query(
                        query_texts=[query_text],
                        n_results=min(18, total_chroma),
                        where=chroma_where,
                        include=["distances"],
                    )
                    for cid, dist in zip(
                        chroma_res.get("ids", [[]])[0],
                        chroma_res.get("distances", [[]])[0],
                    ):
                        stage2_scores[int(cid)] = float(dist)
            except Exception:
                stage2_scores = {}

        candidate_ids = list(dict.fromkeys([*stage2_scores.keys(), *stage1_ids]))
        if not candidate_ids:
            # Fallback to highest-voted movies matching filter if query shares zero TF-IDF tokens
            fallback_rows = conn.execute(
                f"""
                SELECT m.movie_id FROM movies m {joins}
                WHERE {where_sql}
                ORDER BY m.num_votes DESC
                LIMIT 15
                """,
                params,
            ).fetchall()
            candidate_ids = [int(r["movie_id"]) for r in fallback_rows]

        placeholders = ",".join("?" for _ in candidate_ids)
        rows = conn.execute(
            f"SELECT * FROM movies WHERE movie_id IN ({placeholders})",
            candidate_ids,
        ).fetchall()
        row_map = {int(r["movie_id"]): r for r in rows}

        # Stage 3: Neural all-MiniLM-L6-v2 reranking for unified L2 distance scoring.
        missing_ids = [mid for mid in candidate_ids if mid not in stage2_scores and mid in row_map]
        if missing_ids and state.embedding_fn is not None:
            texts_to_embed = [query_text] + [
                f"{row_map[mid]['title']}. {row_map[mid]['tagline']} {row_map[mid]['overview']}".strip()
                for mid in missing_ids
            ]
            vectors = np.asarray(state.embedding_fn(texts_to_embed), dtype=np.float32)
            q_emb = vectors[0]
            doc_embs = vectors[1:]
            l2_dists = np.sum((doc_embs - q_emb) ** 2, axis=1)
            for mid, dist in zip(missing_ids, l2_dists):
                stage2_scores[mid] = float(dist)

        scored_candidates = sorted(
            [
                (
                    stage2_scores.get(
                        mid,
                        1.0 - stage1_scores.get(mid, 0.0) if state.embedding_fn is None else 9.9999,
                    ),
                    mid,
                )
                for mid in candidate_ids
                if mid in row_map
            ],
            key=lambda item: item[0],
        )

        unique_results: list[MovieResult] = []
        seen_titles: set[tuple[str, int | None]] = set()
        for dist, mid in scored_candidates:
            row = row_map[mid]
            title_key = (row["title"].strip().lower(), row["year"])
            if title_key in seen_titles:
                continue
            seen_titles.add(title_key)
            if state.embedding_fn is None:
                stage_label = "tfidf"
            else:
                stage_label = "chroma+tfidf" if mid in stage1_ids else "chroma_neural"
            unique_results.append(
                _row_to_movie_result(
                    row,
                    similarity_score=round(float(dist), 4),
                    source_stage=stage_label,
                )
            )
            if len(unique_results) >= payload.top_k:
                break

        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        return SearchResponse(
            query=query_text,
            min_rating=payload.min_rating,
            genre=payload.genre,
            era=payload.era,
            total_matching_filters=matching_count,
            latency_ms=elapsed_ms,
            results=unique_results,
        )
    finally:
        conn.close()


@app.get("/api/discover")
def discover_movies(
    genre: str = Query("All Genres"),
    min_rating: float = Query(6.5, ge=0.0, le=10.0),
    era: str = Query("all"),
    sort: str = Query("popular"),
    q: str = Query(""),
    page: int = Query(1, ge=1),
    limit: int = Query(12, ge=1, le=24),
) -> dict[str, Any]:
    """Browse and filter the full 52k+ movie catalog by popularity, rating, or release year."""
    joins, where_sql, params = _build_sql_filters(min_rating, genre, era, q)

    order_clause = "m.num_votes DESC"
    if sort == "rating":
        order_clause = "m.imdb_rating DESC, m.num_votes DESC"
    elif sort == "newest":
        order_clause = "m.year DESC, m.num_votes DESC"

    offset = (page - 1) * limit
    conn = _get_db_connection()
    try:
        total = conn.execute(
            f"SELECT COUNT(*) FROM movies m {joins} WHERE {where_sql}",
            params,
        ).fetchone()[0]

        rows = conn.execute(
            f"""
            SELECT m.* FROM movies m {joins}
            WHERE {where_sql}
            ORDER BY {order_clause}
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()

        return {
            "total": int(total),
            "page": page,
            "limit": limit,
            "results": [_row_to_movie_result(r).model_dump() for r in rows],
        }
    finally:
        conn.close()


@app.get("/api/live/search")
def live_api_search(q: str = Query(..., min_length=1, max_length=120)) -> dict[str, Any]:
    """Query live IMDb Suggestion API & iTunes Movie API for real-time movies and trailers."""
    term = q.strip()
    if not term:
        raise HTTPException(status_code=400, detail="Search term cannot be empty.")

    slug = re.sub(r"[^a-z0-9_]+", "_", term.lower()).strip("_") or "movie"
    first_char = slug[0] if slug[0].isalnum() else "x"

    imdb_items: list[dict[str, Any]] = []
    itunes_items: list[dict[str, Any]] = []

    try:
        imdb_url = f"https://v3.sg.media-imdb.com/suggestion/{first_char}/{quote(slug)}.json"
        r = requests.get(imdb_url, headers=HTTP_HEADERS, timeout=6)
        if r.status_code == 200:
            for entry in r.json().get("d", []):
                if entry.get("qid") in {"movie", "tvMovie", "short"} or entry.get("q") in {"feature", "TV movie"}:
                    img = entry.get("i", {})
                    imdb_items.append(
                        {
                            "imdb_id": entry.get("id", ""),
                            "title": entry.get("l", ""),
                            "year": entry.get("y"),
                            "stars": entry.get("s", ""),
                            "poster": img.get("imageUrl", "") if isinstance(img, dict) else "",
                            "imdb_url": f"https://www.imdb.com/title/{entry.get('id', '')}/",
                            "source": "IMDb Live API",
                        }
                    )
    except Exception:
        pass

    try:
        itunes_url = "https://itunes.apple.com/search"
        r = requests.get(
            itunes_url,
            params={"media": "movie", "entity": "movie", "limit": 9, "term": term},
            headers=HTTP_HEADERS,
            timeout=6,
        )
        if r.status_code == 200:
            for item in r.json().get("results", []):
                artwork = str(item.get("artworkUrl100", "")).replace("100x100bb", "600x900bb")
                release = str(item.get("releaseDate", ""))[:4]
                itunes_items.append(
                    {
                        "track_id": item.get("trackId"),
                        "title": item.get("trackName", ""),
                        "year": int(release) if release.isdigit() else None,
                        "genre": item.get("primaryGenreName", ""),
                        "director": item.get("artistName", ""),
                        "overview": item.get("longDescription") or item.get("shortDescription") or "",
                        "poster": artwork,
                        "preview_url": item.get("previewUrl", ""),
                        "content_rating": item.get("contentAdvisoryRating", ""),
                        "store_url": item.get("trackViewUrl", ""),
                        "source": "iTunes Movie API",
                    }
                )
    except Exception:
        pass

    return {
        "query": term,
        "imdb_results": imdb_items[:12],
        "itunes_results": itunes_items[:9],
    }


FEATURED_TITLES = [
    "Inception",
    "Interstellar",
    "The Dark Knight",
    "Spider-Man: Into the Spider-Verse",
    "Blade Runner 2049",
    "Mad Max: Fury Road",
]
_featured_cache: dict[str, Any] = {"items": [], "expires": 0.0}
FEATURED_TTL_SECONDS = 3600


def _lookup_featured_item(title: str) -> dict[str, Any] | None:
    """Resolve one curated title to catalog metadata plus a live iTunes trailer URL."""
    conn = _get_db_connection()
    try:
        row = conn.execute(
            "SELECT movie_id, title, year, imdb_rating, backdrop, poster "
            "FROM movies WHERE title = ? ORDER BY num_votes DESC LIMIT 1",
            (title,),
        ).fetchone()
    finally:
        conn.close()
    if row is None:
        return None

    trailer_url = ""
    try:
        r = requests.get(
            "https://itunes.apple.com/search",
            params={"media": "movie", "entity": "movie", "limit": 5, "term": title},
            headers=HTTP_HEADERS,
            timeout=2.0,
        )
        if r.status_code == 200:
            for item in r.json().get("results", []):
                name = str(item.get("trackName", "")).lower()
                item_year = str(item.get("releaseDate", ""))[:4]
                year_ok = (
                    not row["year"]
                    or not item_year.isdigit()
                    or abs(int(item_year) - int(row["year"])) <= 2
                )
                if title.lower() in name and year_ok and item.get("previewUrl"):
                    trailer_url = item["previewUrl"]
                    break
    except Exception:
        trailer_url = ""

    return {
        "movie_id": int(row["movie_id"]),
        "title": row["title"],
        "year": row["year"],
        "imdb_rating": float(row["imdb_rating"]),
        "backdrop": row["backdrop"] or row["poster"] or "",
        "trailer_url": trailer_url,
    }


@app.get("/api/featured/trailers")
def featured_trailers() -> dict[str, Any]:
    """Curated hero reel: iconic films with live iTunes trailer previews and TMDB backdrops."""
    now = time.time()
    if _featured_cache["items"] and now < _featured_cache["expires"]:
        return {"items": _featured_cache["items"]}

    items: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=len(FEATURED_TITLES)) as pool:
        for found in pool.map(_lookup_featured_item, FEATURED_TITLES):
            if found:
                items.append(found)

    if items:
        _featured_cache["items"] = items
        _featured_cache["expires"] = now + FEATURED_TTL_SECONDS
    return {"items": items}


@app.get("/api/movie/{movie_id}/enrich")
def enrich_movie(movie_id: int) -> dict[str, Any]:
    """Fetch live Wikipedia summary and iTunes trailer preview for a catalog movie."""
    conn = _get_db_connection()
    try:
        row = conn.execute(
            "SELECT movie_id, title, year, tconst FROM movies WHERE movie_id = ?",
            (movie_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Movie not found.")
        title = row["title"]
        year = row["year"]
    finally:
        conn.close()

    wiki_summary = ""
    wiki_url = ""
    trailer_url = ""
    itunes_url = ""

    # Live Wikipedia REST summary lookup
    candidates = [f"{title} ({year} film)", f"{title} (film)", title] if year else [f"{title} (film)", title]
    for candidate in candidates:
        try:
            wiki_api = f"https://en.wikipedia.org/api/rest_v1/page/summary/{quote(candidate.replace(' ', '_'))}"
            r = requests.get(wiki_api, headers=HTTP_HEADERS, timeout=4)
            if r.status_code == 200:
                data = r.json()
                extract = str(data.get("extract", ""))
                if extract and data.get("type") != "disambiguation":
                    wiki_summary = extract
                    wiki_url = data.get("content_urls", {}).get("desktop", {}).get("page", "")
                    break
        except Exception:
            continue

    # Live iTunes trailer lookup
    try:
        r = requests.get(
            "https://itunes.apple.com/search",
            params={"media": "movie", "entity": "movie", "limit": 5, "term": title},
            headers=HTTP_HEADERS,
            timeout=2.0,
        )
        if r.status_code == 200:
            for item in r.json().get("results", []):
                name = str(item.get("trackName", "")).lower()
                item_year = str(item.get("releaseDate", ""))[:4]
                if title.lower() in name and (not year or not item_year or abs(int(item_year) - int(year)) <= 2):
                    trailer_url = item.get("previewUrl", "") or ""
                    itunes_url = item.get("trackViewUrl", "") or ""
                    if trailer_url:
                        break
    except Exception:
        pass

    return {
        "movie_id": movie_id,
        "wiki_summary": wiki_summary,
        "wiki_url": wiki_url,
        "trailer_url": trailer_url,
        "itunes_url": itunes_url,
    }


if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
