from pathlib import Path
import os
import ast
import re
import mimetypes
from functools import lru_cache
from datetime import datetime, timedelta

import pickle
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
import requests
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
MOVIE_PKL = BASE_DIR / "movie_list.pkl"
SIMILARITY_PKL = BASE_DIR / "similarity.pkl"
MOVIES_CSV = BASE_DIR / "tmdb_5000_movies.csv"
TMDB_BASE_URL = "https://api.themoviedb.org/3"
LOCAL_MOVIES_DIR = BASE_DIR.parent / "my-movie"
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mkv", ".webm", ".mov", ".avi", ".m4v"}


def load_tmdb_api_key():
    env_key = os.getenv("TMDB_API_KEY", "").strip()
    if env_key:
        return env_key

    candidate_files = [
        BASE_DIR.parent / ".env",
        BASE_DIR.parent / "frontend" / "cineflex-react" / ".env",
    ]
    for env_file in candidate_files:
        if not env_file.exists():
            continue
        for raw_line in env_file.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            if key.strip() in {"TMDB_API_KEY", "VITE_TMDB_API_KEY"}:
                return value.strip().strip("\"'")
    return ""


TMDB_API_KEY = load_tmdb_api_key()

app = Flask(__name__)
CORS(app)

# Simple cache for TMDB responses
_cache = {}
_cache_times = {}


@app.get("/")
def index():
    return jsonify(
        {
            "ok": True,
            "message": "Cineflix ML API is running.",
            "routes": ["/health", "/api/titles", "/api/recommendations", "/api/metrics", "/api/tmdb"],
        }
    )


with open(MOVIE_PKL, "rb") as movie_file:
    movies = pickle.load(movie_file)
with open(SIMILARITY_PKL, "rb") as similarity_file:
    similarity = pickle.load(similarity_file)

fallback_movies = pd.read_csv(MOVIES_CSV)
fallback_movies = fallback_movies.fillna("")
fallback_movies["id"] = pd.to_numeric(fallback_movies["id"], errors="coerce")
fallback_movies = fallback_movies.dropna(subset=["id"]).copy()
fallback_movies["id"] = fallback_movies["id"].astype(int)
fallback_movies["vote_average"] = pd.to_numeric(
    fallback_movies.get("vote_average", 0),
    errors="coerce",
).fillna(0.0)
fallback_movies["vote_count"] = pd.to_numeric(
    fallback_movies.get("vote_count", 0),
    errors="coerce",
).fillna(0)
fallback_movies["popularity"] = pd.to_numeric(
    fallback_movies.get("popularity", 0),
    errors="coerce",
).fillna(0.0)

movies["title_lower"] = movies["title"].str.lower()


def parse_genres(value):
    if not value:
        return []
    try:
        parsed = ast.literal_eval(value)
        if isinstance(parsed, list):
            return [g for g in parsed if isinstance(g, dict) and "id" in g and "name" in g]
    except (ValueError, SyntaxError):
        return []
    return []


fallback_movies["genres_list"] = fallback_movies["genres"].apply(parse_genres)

genre_lookup = {}
for glist in fallback_movies["genres_list"]:
    for g in glist:
        genre_lookup[int(g["id"])] = g["name"]

fallback_by_id = fallback_movies.set_index("id", drop=False)


def build_tmdb_movie_item(row):
    genre_ids = [int(g["id"]) for g in row.get("genres_list", [])]
    title = row.get("title") or row.get("original_title") or "Unknown"
    return {
        "id": int(row["id"]),
        "title": title,
        "name": title,
        "poster_path": row.get("poster_path") or None,
        "overview": row.get("overview") or "",
        "release_date": row.get("release_date") or "",
        "vote_average": float(row.get("vote_average", 0.0) or 0.0),
        "genre_ids": genre_ids,
    }


def fallback_trending(limit=20):
    ranked = fallback_movies.sort_values(
        by=["vote_count", "popularity", "vote_average"],
        ascending=False,
    ).head(limit)
    return [build_tmdb_movie_item(r) for _, r in ranked.iterrows()]


def fallback_search(query, limit=20):
    q = (query or "").strip().lower()
    if not q:
        return []
    starts = fallback_movies[fallback_movies["title"].str.lower().str.startswith(q, na=False)]
    contains = fallback_movies[
        fallback_movies["title"].str.lower().str.contains(q, na=False)
        & ~fallback_movies.index.isin(starts.index)
    ]
    merged = pd.concat([starts, contains], axis=0).head(limit)
    return [build_tmdb_movie_item(r) for _, r in merged.iterrows()]


def fallback_details(movie_id):
    if movie_id not in fallback_by_id.index:
        return None
    row = fallback_by_id.loc[movie_id]
    item = build_tmdb_movie_item(row)
    item["genres"] = [{"id": int(g["id"]), "name": g["name"]} for g in row.get("genres_list", [])]
    return item


def fallback_recommendations(movie_id, k=20):
    source_row = movies[movies["movie_id"] == movie_id]
    if source_row.empty:
        return fallback_trending(limit=k)

    idx = int(source_row.index[0])
    distances = similarity[idx]
    ranked = sorted(
        list(enumerate(distances)),
        reverse=True,
        key=lambda x: x[1],
    )[1 : k + 1]

    items = []
    for rec_idx, _ in ranked:
        movie_id_value = int(movies.iloc[rec_idx]["movie_id"])
        if movie_id_value in fallback_by_id.index:
            row = fallback_by_id.loc[movie_id_value]
            items.append(build_tmdb_movie_item(row))
        else:
            items.append(
                {
                    "id": movie_id_value,
                    "title": str(movies.iloc[rec_idx]["title"]),
                    "name": str(movies.iloc[rec_idx]["title"]),
                    "poster_path": None,
                    "overview": "",
                    "release_date": "",
                    "vote_average": 0.0,
                    "genre_ids": [],
                }
            )
    return items


def fallback_discover(with_genres, limit=20):
    ids = [int(v) for v in str(with_genres or "").split(",") if v.strip().isdigit()]
    if not ids:
        return fallback_trending(limit=limit)

    def has_any_genre(glist):
        gset = {int(g["id"]) for g in glist}
        return any(g in gset for g in ids)

    filtered = fallback_movies[fallback_movies["genres_list"].apply(has_any_genre)]
    ranked = filtered.sort_values(by=["popularity", "vote_average"], ascending=False).head(limit)
    return [build_tmdb_movie_item(r) for _, r in ranked.iterrows()]


def movie_genre_ids(movie_id):
    if movie_id not in fallback_by_id.index:
        return []
    row = fallback_by_id.loc[movie_id]
    genres = row.get("genres_list", [])
    return [int(g["id"]) for g in genres if isinstance(g, dict) and "id" in g]


def recommendation_overlap_score(source_genres, recommended_genres):
    source = {int(g) for g in source_genres}
    recommended = {int(g) for g in recommended_genres}
    if not source or not recommended:
        return 0.0
    overlap = source.intersection(recommended)
    return 1.0 if overlap else 0.0


@lru_cache(maxsize=32)
def compute_recommendation_metrics(k=10):
    total_movies = len(movies)
    evaluated_movies = 0
    total_hits = 0
    hit_movies = 0

    for idx in range(total_movies):
        source_movie_id = int(movies.iloc[idx]["movie_id"])
        source_genres = movie_genre_ids(source_movie_id)
        if not source_genres:
            continue

        distances = similarity[idx]
        ranked = sorted(
            list(enumerate(distances)),
            reverse=True,
            key=lambda x: x[1],
        )[1 : k + 1]

        hits = 0
        for rec_idx, _ in ranked:
            rec_movie_id = int(movies.iloc[rec_idx]["movie_id"])
            rec_genres = movie_genre_ids(rec_movie_id)
            hits += int(recommendation_overlap_score(source_genres, rec_genres) > 0)

        evaluated_movies += 1
        total_hits += hits
        if hits > 0:
            hit_movies += 1

    accuracy_proxy = (total_hits / (evaluated_movies * max(k, 1)) * 100.0) if evaluated_movies else 0.0
    hit_rate = (hit_movies / evaluated_movies * 100.0) if evaluated_movies else 0.0

    return {
        "k": k,
        "evaluated_movies": evaluated_movies,
        "accuracy_proxy": round(accuracy_proxy, 2),
        "hit_rate": round(hit_rate, 2),
        "average_relevant_recommendations": round(total_hits / evaluated_movies if evaluated_movies else 0.0, 2),
        "method": "Genre overlap in top-k recommendations",
    }


def local_tmdb_response(path, params):
    if path == "/trending/movie/week":
        return {"results": fallback_trending(limit=20), "source": "local_fallback"}

    if path == "/genre/movie/list":
        genres = [{"id": gid, "name": name} for gid, name in sorted(genre_lookup.items(), key=lambda x: x[1])]
        return {"genres": genres, "source": "local_fallback"}

    if path == "/search/movie":
        return {
            "results": fallback_search(params.get("query", ""), limit=20),
            "source": "local_fallback",
        }

    if path == "/discover/movie":
        return {
            "results": fallback_discover(params.get("with_genres", ""), limit=20),
            "source": "local_fallback",
        }

    video_match = re.fullmatch(r"/movie/(\d+)/videos", path)
    if video_match:
        return {"results": [], "source": "local_fallback"}

    rec_match = re.fullmatch(r"/movie/(\d+)/recommendations", path)
    if rec_match:
        movie_id = int(rec_match.group(1))
        return {
            "results": fallback_recommendations(movie_id, k=20),
            "source": "local_fallback",
        }

    detail_match = re.fullmatch(r"/movie/(\d+)", path)
    if detail_match:
        movie_id = int(detail_match.group(1))
        details = fallback_details(movie_id)
        if details:
            details["source"] = "local_fallback"
            return details
        return None

    return None


def find_best_title_match(query):
    q = (query or "").strip().lower()
    if not q:
        return None

    exact = movies[movies["title_lower"] == q]
    if not exact.empty:
        return exact.iloc[0]

    starts = movies[movies["title_lower"].str.startswith(q, na=False)]
    if not starts.empty:
        return starts.iloc[0]

    contains = movies[movies["title_lower"].str.contains(q, na=False)]
    if not contains.empty:
        return contains.iloc[0]

    return None


@app.get("/health")
def health():
    return jsonify({"ok": True, "movies": int(len(movies))})


@app.get("/api/local-movies")
def list_local_movies():
    if not LOCAL_MOVIES_DIR.exists():
        return jsonify({"results": []})

    files = [
        p.name
        for p in LOCAL_MOVIES_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in ALLOWED_VIDEO_EXTENSIONS
    ]
    files.sort(key=lambda x: x.lower())
    return jsonify({"results": files})


@app.get("/api/local-movies/stream")
def stream_local_movie():
    name = (request.args.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Missing movie name."}), 400

    safe_name = Path(name).name
    if safe_name != name:
        return jsonify({"error": "Invalid movie name."}), 400

    file_path = LOCAL_MOVIES_DIR / safe_name
    if file_path.suffix.lower() not in ALLOWED_VIDEO_EXTENSIONS:
        return jsonify({"error": "Unsupported file type."}), 400
    if not file_path.exists() or not file_path.is_file():
        return jsonify({"error": "Movie not found."}), 404

    mime, _ = mimetypes.guess_type(str(file_path))
    return send_file(
        file_path,
        mimetype=mime or "application/octet-stream",
        as_attachment=False,
        conditional=True,
        max_age=0,
    )


@app.get("/api/tmdb")
def tmdb_proxy():
    path = request.args.get("path", "").strip()
    if not path.startswith("/"):
        return jsonify({"error": "Invalid TMDB path."}), 400

    params = request.args.to_dict(flat=True)
    params.pop("path", None)
    params.setdefault("api_key", TMDB_API_KEY)
    params.setdefault("language", "en-US")

    # Cache key
    cache_key = f"{path}_{str(sorted(params.items()))}"

    # Check cache (5 min TTL)
    if cache_key in _cache:
        cache_time = _cache_times.get(cache_key, datetime.now())
        if datetime.now() - cache_time < timedelta(minutes=5):
            return jsonify(_cache[cache_key])

    try:
        response = requests.get(
            f"{TMDB_BASE_URL}{path}",
            params=params,
            timeout=10,
        )
    except requests.RequestException:
        fallback_payload = local_tmdb_response(path, params)
        if fallback_payload is not None:
            _cache[cache_key] = fallback_payload
            _cache_times[cache_key] = datetime.now()
            return jsonify(fallback_payload)
        return jsonify({"error": "Unable to reach TMDB from backend."}), 502

    try:
        payload = response.json()
    except ValueError:
        payload = {"error": response.text or "TMDB returned non-JSON response."}

    # Cache the result
    _cache[cache_key] = payload
    _cache_times[cache_key] = datetime.now()

    return jsonify(payload), response.status_code


@app.get("/api/titles")
def title_suggestions():
    query = request.args.get("query", "")
    limit = int(request.args.get("limit", 8))
    q = query.strip().lower()

    if len(q) < 1:
        return jsonify({"results": []})

    starts = movies[movies["title_lower"].str.startswith(q, na=False)].head(limit)
    remaining = max(limit - len(starts), 0)

    if remaining > 0:
        contains = movies[
            movies["title_lower"].str.contains(q, na=False)
            & ~movies.index.isin(starts.index)
        ].head(remaining)
        merged = list(starts["title"].values) + list(contains["title"].values)
    else:
        merged = list(starts["title"].values)

    return jsonify({"results": merged})


@app.get("/api/recommendations")
def recommend_movies():
    title = request.args.get("title", "")
    k = int(request.args.get("k", 14))

    matched = find_best_title_match(title)
    if matched is None:
        return jsonify({"error": "Movie not found in ML dataset."}), 404

    index = int(matched.name)
    distances = similarity[index]

    movie_list = sorted(
        list(enumerate(distances)),
        reverse=True,
        key=lambda x: x[1],
    )[1 : k + 1]

    results = []
    for idx, score in movie_list:
        item = movies.iloc[idx]
        results.append(
            {
                "title": item["title"],
                "movie_id": int(item["movie_id"]),
                "poster_path": item.get("poster_path"),
                "score": float(score),
            }
        )

    return jsonify(
        {
            "selected": {
                "title": matched["title"],
                "movie_id": int(matched["movie_id"]),
                "poster_path": matched.get("poster_path"),
            },
            "recommendations": results,
        }
    )


@app.get("/api/metrics")
def model_metrics():
    k = int(request.args.get("k", 10))
    k = max(1, min(k, 20))
    return jsonify(
        {
            "metric": "recommendation_accuracy_proxy",
            "description": "Offline recommendation quality measured by genre overlap in top-k results.",
            "results": compute_recommendation_metrics(k),
        }
    )


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False, threaded=True)
