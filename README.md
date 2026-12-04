# Movie Finder â€” Hybrid ML & Live Cinema Search

A professional, full-stack ML movie discovery web application built with **FastAPI**, **ChromaDB** (`all-MiniLM-L6-v2`), **scikit-learn TF-IDF**, **SQLite**, and live external APIs (**IMDb Suggestion API**, **iTunes Movie API**, **Wikipedia REST API**).

## Architecture

- **52,900+ Movie Catalog (`backend/data_prep.py`)**:
  - Uses `HenryWaltson/TMDB-IMDB-Movies-Dataset` (`numVotes >= 1,000`, adult-filtered, deduplicated).
  - Stores full metadata (titles, TMDB posters & backdrops, genres, IMDb ratings & vote counts, release years, runtimes, taglines, directors, writers, cast, keywords, overviews) in **SQLite** (`data/movies_catalog.db`).
  - Builds a bigram **TF-IDF vector matrix** across all 52,900+ movies (`data/tfidf_bundle.joblib`).
  - Persists neural `all-MiniLM-L6-v2` embeddings for top movies in **ChromaDB** (`chroma_db/`).
- **Two-Stage Hybrid ML + Live API Backend (`backend/main.py`)**:
  - `POST /api/search` â€” Combines 52k+ TF-IDF retrieval + ChromaDB neural vector search + unified `all-MiniLM-L6-v2` L2 distance reranking, filtered by minimum IMDb rating, genre, and release era.
  - `GET /api/discover` â€” Fast SQLite catalog explorer across 52k+ movies sorted by popularity, rating, or release year.
  - `GET /api/live/search` â€” Real-time search via **IMDb Suggestion API** and **iTunes Movie Search API** (including playable trailer previews).
  - `GET /api/movie/{movie_id}/enrich` â€” Live **Wikipedia REST API** summaries and **iTunes** trailer previews in the movie detail modal.
- **Obsidian Cinema Frontend (`ui/` -> `frontend/`)**:
  - Built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Motion (`motion/react`)**, and **Phosphor Icons**.
  - Features a floating **Fluid Island** navigation bar (`layoutId` spring tabs), **2-Line Command Hero** (`/` shortcut), **Gapless Asymmetric Bento** grid (`BorderBeam` crowning the #1 semantic match), **Morphing Detail Modal** (live Wikipedia + iTunes trailer streams), **1-Click Find Similar** plot chaining, and a persistent **Watchlist Drawer**.
  - Compiles directly into `frontend/` so FastAPI serves the entire production SPA at `http://127.0.0.1:8000/`.

## Setup & Run

```powershell
# 1. Backend & Production App (serves compiled React SPA at http://127.0.0.1:8000)
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m backend.data_prep
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000

# 2. Optional Frontend HMR Development (proxies /api -> 127.0.0.1:8000)
cd ui
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # outputs production bundle to ../frontend
```

Open `http://127.0.0.1:8000` in your browser.

## Search behavior

Normal search defaults to all genres, all years, and no rating minimum. Optional rating, genre, and era filters apply when the user submits the search. Example prompts never change filters. Exact titles are matched without punctuation before neural plot retrieval. Remakes remain distinct by title and year.

The normal search independently queries `/api/titles/live`, a four-second IMDb suggestion lookup with a five-minute bounded cache. Live suggestions can include recent and upcoming films missing from the local dataset, which originally requires at least 1,000 votes. IMDb suggestions do not provide ratings or genres, so live matches are displayed separately and explicitly excluded from catalog filtering. Provider errors are distinct from an empty response. This lookup is best for titles, not arbitrary plot descriptions.

The movie detail dialog uses an opaque surface, initial focus, focus containment, scroll locking, Escape dismissal, and focus restoration. Catalog results use consistent cards. The cinematic background trailer slideshow remains on the search page, with still-image fallback when trailers cannot load.

Validation: `python -m unittest tests.test_search_behavior -v`, `python -m unittest tests.test_api -v`, and `npm --prefix ui run build`.

## Inline exact-match trailers

The exact-film card includes a click-to-play trailer player. Verified official YouTube trailers are stored by IMDb ID, normalized title, and release year in `ui/public/official-trailers.json`; these checks prevent a trailer for a sequel or remake being substituted. The Spider-Man: Brand New Day entry points to Sony Pictures Entertainment's published trailer: https://www.youtube.com/watch?v=62bIsvRcPv0 .

For other exact matches, the player checks the existing live Apple Movies lookup and accepts only an exact normalized title and matching release year with an HTTPS preview URL. Missing trailers and failed lookups have separate availability states. Starting the player pauses the decorative hero reel; closing the player or changing the selected film stops playback. A source link remains available for provider embedding restrictions. Videos do not autoplay before the user presses Play.
