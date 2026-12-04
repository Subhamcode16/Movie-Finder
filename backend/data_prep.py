"""Build the large-scale 52k+ movie SQLite catalog, TF-IDF ML index, and ChromaDB neural vector store."""

from __future__ import annotations

import json
import os
import sqlite3
import sys
from pathlib import Path
from typing import Any

import chromadb
from chromadb.utils.embedding_functions import DefaultEmbeddingFunction
import joblib
import pandas as pd
import requests
from sklearn.feature_extraction.text import TfidfVectorizer

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
PARQUET_PATH = DATA_DIR / "tmdb_imdb_movies.parquet"
SQLITE_PATH = DATA_DIR / "movies_catalog.db"
TFIDF_PATH = DATA_DIR / "tfidf_bundle.joblib"
SUMMARY_PATH = DATA_DIR / "metadata_summary.json"
CHROMA_DIR = PROJECT_ROOT / "chroma_db"
COLLECTION_NAME = "movies_tmdb_imdb"

DATASET_PARQUET_URL = (
    "https://huggingface.co/datasets/HenryWaltson/TMDB-IMDB-Movies-Dataset/"
    "resolve/refs%2Fconvert%2Fparquet/default/train/0000.parquet"
)

TMDB_POSTER_BASE = "https://image.tmdb.org/t/p/w500"
TMDB_BACKDROP_BASE = "https://image.tmdb.org/t/p/w1280"
MIN_VOTES_THRESHOLD = 1000
CHROMA_NEURAL_CAP = 2500


def download_dataset_if_needed(parquet_path: Path = PARQUET_PATH) -> Path:
    """Download the TMDB-IMDB dataset parquet if not already cached locally."""
    if parquet_path.exists() and parquet_path.stat().st_size > 100_000_000:
        return parquet_path

    parquet_path.parent.mkdir(parents=True, exist_ok=True)
    print(f"Downloading TMDB-IMDB dataset from {DATASET_PARQUET_URL}...")
    with requests.get(DATASET_PARQUET_URL, stream=True, timeout=180) as response:
        response.raise_for_status()
        with parquet_path.open("wb") as fh:
            for chunk in response.iter_content(chunk_size=1024 * 1024):
                if chunk:
                    fh.write(chunk)
    print(f"Saved dataset to {parquet_path}")
    return parquet_path


def _clean_str(val: Any) -> str:
    if isinstance(val, str):
        return val.strip()
    return ""


def _parse_year(release_date: str) -> int | None:
    if len(release_date) >= 4 and release_date[:4].isdigit():
        return int(release_date[:4])
    return None


def _build_image_url(path_val: str, base_url: str) -> str:
    if not path_val:
        return ""
    if path_val.startswith("http"):
        return path_val
    return f"{base_url}{path_val if path_val.startswith('/') else '/' + path_val}"


def prepare_catalog_dataframe(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str]]:
    """Filter, clean, and deduplicate the 434k raw rows into a rich movie catalog."""
    filtered = df.copy()
    filtered = filtered[filtered["adult"] != True]  # noqa: E712
    filtered = filtered[filtered["numVotes"].fillna(0) >= MIN_VOTES_THRESHOLD]
    filtered = filtered.dropna(
        subset=["id", "title", "overview", "genres", "averageRating", "poster_path"]
    )
    filtered["title_clean"] = filtered["title"].astype(str).str.strip()
    filtered["overview_clean"] = filtered["overview"].astype(str).str.strip()
    filtered = filtered[
        (filtered["title_clean"].str.len() > 0)
        & (filtered["overview_clean"].str.len() > 20)
    ]

    # Sort by IMDb vote count descending so deduplication keeps canonical entries.
    filtered = filtered.sort_values("numVotes", ascending=False)
    filtered = filtered.drop_duplicates(subset=["id"], keep="first")
    if "tconst" in filtered.columns:
        has_tconst = filtered["tconst"].notna() & (filtered["tconst"].astype(str).str.len() > 0)
        with_tc = filtered[has_tconst].drop_duplicates(subset=["tconst"], keep="first")
        without_tc = filtered[~has_tconst]
        filtered = pd.concat([with_tc, without_tc], ignore_index=True)
        filtered = filtered.sort_values("numVotes", ascending=False)

    all_genres: set[str] = set()
    rows: list[dict[str, Any]] = []

    for _, row in filtered.iterrows():
        raw_genres = _clean_str(row.get("genres"))
        genre_list = [g.strip() for g in raw_genres.split(",") if g.strip()]
        if not genre_list:
            continue
        all_genres.update(genre_list)

        release_date = _clean_str(row.get("release_date"))
        year = _parse_year(release_date)
        runtime_raw = row.get("runtime")
        runtime = int(runtime_raw) if pd.notna(runtime_raw) and float(runtime_raw) > 0 else 0

        poster_url = _build_image_url(_clean_str(row.get("poster_path")), TMDB_POSTER_BASE)
        backdrop_url = _build_image_url(_clean_str(row.get("backdrop_path")), TMDB_BACKDROP_BASE)
        tagline = _clean_str(row.get("tagline"))
        keywords = _clean_str(row.get("keywords"))
        directors = _clean_str(row.get("directors"))
        writers = _clean_str(row.get("writers"))
        cast_members = _clean_str(row.get("cast"))
        tconst = _clean_str(row.get("tconst"))
        language = _clean_str(row.get("original_language"))

        rows.append(
            {
                "movie_id": int(row["id"]),
                "tconst": tconst,
                "title": row["title_clean"],
                "release_date": release_date,
                "year": year,
                "runtime": runtime,
                "genres": ";".join(genre_list),
                "genre_list": genre_list,
                "imdb_rating": round(float(row["averageRating"]), 1),
                "num_votes": int(row["numVotes"]),
                "popularity": round(float(row.get("popularity") or 0.0), 2),
                "poster": poster_url,
                "backdrop": backdrop_url,
                "tagline": tagline,
                "overview": row["overview_clean"],
                "keywords": keywords,
                "directors": directors,
                "writers": writers,
                "cast_members": cast_members,
                "language": language,
            }
        )

    catalog_df = pd.DataFrame(rows)
    return catalog_df, sorted(all_genres)


def _write_sqlite_catalog(catalog_df: pd.DataFrame) -> None:
    """Persist full movie catalog and genre index in SQLite for fast filtering."""
    tmp_db = SQLITE_PATH.with_suffix(".tmp.db")
    if tmp_db.exists():
        tmp_db.unlink()

    conn = sqlite3.connect(tmp_db)
    try:
        conn.executescript(
            """
            PRAGMA journal_mode=WAL;
            CREATE TABLE movies (
                movie_id INTEGER PRIMARY KEY,
                tconst TEXT,
                title TEXT NOT NULL,
                release_date TEXT,
                year INTEGER,
                runtime INTEGER,
                genres TEXT NOT NULL,
                imdb_rating REAL NOT NULL,
                num_votes INTEGER NOT NULL,
                popularity REAL NOT NULL,
                poster TEXT,
                backdrop TEXT,
                tagline TEXT,
                overview TEXT NOT NULL,
                keywords TEXT,
                directors TEXT,
                writers TEXT,
                cast_members TEXT,
                language TEXT
            );
            CREATE TABLE movie_genres (
                movie_id INTEGER NOT NULL,
                genre TEXT NOT NULL,
                PRIMARY KEY (movie_id, genre)
            );
            CREATE INDEX idx_movies_rating ON movies (imdb_rating);
            CREATE INDEX idx_movies_votes ON movies (num_votes DESC);
            CREATE INDEX idx_movies_year ON movies (year);
            CREATE INDEX idx_movie_genres_genre ON movie_genres (genre, movie_id);
            """
        )

        movie_tuples = [
            (
                int(r.movie_id),
                r.tconst,
                r.title,
                r.release_date,
                int(r.year) if pd.notna(r.year) else None,
                int(r.runtime),
                r.genres,
                float(r.imdb_rating),
                int(r.num_votes),
                float(r.popularity),
                r.poster,
                r.backdrop,
                r.tagline,
                r.overview,
                r.keywords,
                r.directors,
                r.writers,
                r.cast_members,
                r.language,
            )
            for r in catalog_df.itertuples(index=False)
        ]
        conn.executemany(
            """
            INSERT INTO movies VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            movie_tuples,
        )

        genre_tuples = [
            (int(r.movie_id), g)
            for r in catalog_df.itertuples(index=False)
            for g in r.genre_list
        ]
        conn.executemany(
            "INSERT OR IGNORE INTO movie_genres VALUES (?, ?)",
            genre_tuples,
        )
        conn.commit()
    finally:
        conn.close()

    if SQLITE_PATH.exists():
        SQLITE_PATH.unlink()
    tmp_db.replace(SQLITE_PATH)


def _build_tfidf_index(catalog_df: pd.DataFrame) -> None:
    """Build and save a TF-IDF vector index over all 52k+ movies."""
    print(f"Building TF-IDF ML index for {len(catalog_df):,} movies...")
    corpus = (
        catalog_df["title"]
        + ". "
        + catalog_df["tagline"]
        + " "
        + catalog_df["overview"]
        + " "
        + catalog_df["keywords"]
        + " "
        + catalog_df["genres"].str.replace(";", " ")
        + " "
        + catalog_df["directors"]
        + " "
        + catalog_df["cast_members"]
    ).tolist()

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=85000,
        sublinear_tf=True,
        stop_words="english",
        min_df=2,
    )
    matrix = vectorizer.fit_transform(corpus)
    movie_ids = catalog_df["movie_id"].astype(int).tolist()

    joblib.dump(
        {
            "vectorizer": vectorizer,
            "matrix": matrix,
            "movie_ids": movie_ids,
        },
        TFIDF_PATH,
        compress=3,
    )
    print(f"Saved TF-IDF matrix {matrix.shape} to {TFIDF_PATH}")


def _build_chroma_neural_index(catalog_df: pd.DataFrame, force_rebuild: bool) -> int:
    """Embed and persist the top movies in ChromaDB using all-MiniLM-L6-v2."""
    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    embedding_fn = DefaultEmbeddingFunction()

    top_df = catalog_df.head(CHROMA_NEURAL_CAP)
    if force_rebuild:
        try:
            client.delete_collection(name=COLLECTION_NAME)
        except Exception:
            pass

    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        embedding_function=embedding_fn,
    )
    if collection.count() == len(top_df) and not force_rebuild:
        print(f"ChromaDB collection '{COLLECTION_NAME}' already has {len(top_df)} neural vectors.")
        return len(top_df)

    if collection.count() > 0:
        client.delete_collection(name=COLLECTION_NAME)
        collection = client.get_or_create_collection(
            name=COLLECTION_NAME,
            embedding_function=embedding_fn,
        )

    print(f"Embedding top {len(top_df):,} movies into ChromaDB (all-MiniLM-L6-v2)...")
    records = []
    for r in top_df.itertuples(index=False):
        doc = f"{r.title}. {r.tagline} {r.overview}".strip()
        meta: dict[str, Any] = {
            "movie_id": int(r.movie_id),
            "title": r.title,
            "genres": r.genres,
            "imdb_rating": float(r.imdb_rating),
            "year": int(r.year) if pd.notna(r.year) else 0,
            "poster": r.poster,
        }
        for g in r.genre_list:
            meta[f"genre_{g}"] = True
        records.append((str(r.movie_id), doc, meta))

    batch_size = 200
    for start in range(0, len(records), batch_size):
        batch = records[start : start + batch_size]
        collection.upsert(
            ids=[b[0] for b in batch],
            documents=[b[1] for b in batch],
            metadatas=[b[2] for b in batch],
        )
        print(f"  Embedded {min(start + batch_size, len(records))} / {len(records)}")

    return len(records)


def build_all_indexes(force_rebuild: bool = False) -> dict[str, Any]:
    """Ensure SQLite catalog, TF-IDF index, and ChromaDB vector store are ready."""
    if (
        not force_rebuild
        and SQLITE_PATH.exists()
        and TFIDF_PATH.exists()
        and SUMMARY_PATH.exists()
        and CHROMA_DIR.exists()
    ):
        client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        try:
            col = client.get_collection(name=COLLECTION_NAME)
            if col.count() > 0:
                return json.loads(SUMMARY_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass

    parquet_path = download_dataset_if_needed()
    raw_df = pd.read_parquet(parquet_path)
    catalog_df, sorted_genres = prepare_catalog_dataframe(raw_df)

    print(f"Prepared {len(catalog_df):,} clean movies across {len(sorted_genres)} genres.")
    _write_sqlite_catalog(catalog_df)
    _build_tfidf_index(catalog_df)
    neural_count = _build_chroma_neural_index(catalog_df, force_rebuild=force_rebuild)

    years = catalog_df["year"].dropna()
    summary = {
        "total_movies": int(len(catalog_df)),
        "raw_rows": int(len(raw_df)),
        "neural_indexed_movies": int(neural_count),
        "genres": sorted_genres,
        "min_rating": float(catalog_df["imdb_rating"].min()),
        "max_rating": float(catalog_df["imdb_rating"].max()),
        "min_year": int(years.min()) if len(years) else 1900,
        "max_year": int(years.max()) if len(years) else 2026,
        "embedding_model": "all-MiniLM-L6-v2 + TF-IDF Hybrid ML",
        "dataset_source": "TMDB + IMDb Catalog (52k+ Movies) & Live IMDb/iTunes/Wikipedia APIs",
        "collection_name": COLLECTION_NAME,
    }
    SUMMARY_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"All indexes built cleanly. Summary written to {SUMMARY_PATH}")
    return summary


if __name__ == "__main__":
    os.environ.setdefault("ANONYMIZED_TELEMETRY", "False")
    build_all_indexes(force_rebuild="--rebuild" in sys.argv)
