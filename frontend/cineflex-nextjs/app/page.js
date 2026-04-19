"use client";

import { useEffect, useMemo, useState } from "react";

const TABS = {
  RECOMMEND: "recommend",
  TRENDING: "trending",
  GENRE: "genre"
};

function posterUrl(path) {
  if (!path) return "https://dummyimage.com/500x750/1e293b/ffffff&text=CineFlex";
  return `https://image.tmdb.org/t/p/w500${path}`;
}

async function api(type, params = {}) {
  const query = new URLSearchParams({ type, ...params });
  const res = await fetch(`/api/tmdb?${query.toString()}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API request failed");
  return data;
}

function MovieCard({ movie }) {
  return (
    <article className="card">
      <img className="poster" src={posterUrl(movie.poster_path)} alt={movie.title || movie.name} />
      <div className="meta">
        <h4 className="title">{movie.title || movie.name}</h4>
        <p className="small">Rating: {typeof movie.vote_average === "number" ? movie.vote_average.toFixed(1) : "N/A"}</p>
        <p className="small">Genre: {movie.genreText || "N/A"}</p>
      </div>
    </article>
  );
}

export default function Page() {
  const [activeTab, setActiveTab] = useState(TABS.RECOMMEND);
  const [error, setError] = useState("");

  const [selectedTitle, setSelectedTitle] = useState("Avatar");
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  const [trending, setTrending] = useState([]);
  const [genres, setGenres] = useState([]);
  const [genreId, setGenreId] = useState("");
  const [genreMovies, setGenreMovies] = useState([]);

  const [localMovies, setLocalMovies] = useState([]);
  const [localMovieName, setLocalMovieName] = useState("");
  const [player, setPlayer] = useState({ sourceUrl: "" });

  const currentList = useMemo(() => {
    if (activeTab === TABS.RECOMMEND) return recommendations;
    if (activeTab === TABS.TRENDING) return trending;
    return genreMovies;
  }, [activeTab, recommendations, trending, genreMovies]);

  const hydrateGenreText = (movie, genreList) => {
    if (!movie.genre_ids || !genreList?.length) return movie;
    const names = movie.genre_ids
      .map((id) => genreList.find((g) => g.id === id)?.name)
      .filter(Boolean);
    return { ...movie, genreText: names.join(", ") || "N/A" };
  };

  const loadLocalMovies = async () => {
    setError("");
    try {
      const res = await fetch("/api/local-movies?action=list", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load local movies.");
      }
      const list = data.results || [];
      setLocalMovies(list);
      if (!list.length) {
        setLocalMovieName("");
        setPlayer({ sourceUrl: "" });
        return;
      }
      setLocalMovieName((prev) => (prev && list.includes(prev) ? prev : list[0]));
    } catch (e) {
      setError(e.message || "Unable to read local movie folder.");
    }
  };

  const playLocalMovie = () => {
    if (!localMovieName) {
      setError("No movie selected.");
      return;
    }

    const url = `/api/local-movies?action=stream&name=${encodeURIComponent(localMovieName)}`;
    setPlayer({ sourceUrl: url });
  };

  useEffect(() => {
    loadLocalMovies();
  }, []);

  const loadRecommendations = async () => {
    setError("");
    try {
      const [genreData, search] = await Promise.all([
        api("genres"),
        api("search", { query: selectedTitle })
      ]);
      const movie = search.results?.[0];
      if (!movie?.id) {
        setError("Movie not found. Try another title.");
        return;
      }

      const rec = await api("recommendations", { movieId: movie.id });
      const selected = hydrateGenreText(movie, genreData.genres || []);
      const recList = (rec.results || []).slice(0, 12).map((m) => hydrateGenreText(m, genreData.genres || []));

      setSelectedMovie(selected);
      setRecommendations(recList);
      setActiveTab(TABS.RECOMMEND);
    } catch (e) {
      setError(e.message || "Failed to load recommendations.");
    }
  };

  const loadTrending = async () => {
    setError("");
    try {
      const [genreData, trendData] = await Promise.all([api("genres"), api("trending")]);
      const list = (trendData.results || []).slice(0, 16).map((m) => hydrateGenreText(m, genreData.genres || []));
      setTrending(list);
      setActiveTab(TABS.TRENDING);
    } catch (e) {
      setError(e.message || "Failed to load trending movies.");
    }
  };

  const loadGenres = async () => {
    setError("");
    try {
      const data = await api("genres");
      setGenres(data.genres || []);
      if (data.genres?.[0]?.id) {
        setGenreId(String(data.genres[0].id));
      }
    } catch (e) {
      setError(e.message || "Failed to load genres.");
    }
  };

  const loadGenreMovies = async () => {
    if (!genreId) return;
    setError("");
    try {
      const [genreData, discover] = await Promise.all([
        api("genres"),
        api("discoverByGenre", { genreId })
      ]);
      const list = (discover.results || []).slice(0, 16).map((m) => hydrateGenreText(m, genreData.genres || []));
      setGenreMovies(list);
      setActiveTab(TABS.GENRE);
    } catch (e) {
      setError(e.message || "Failed to load genre movies.");
    }
  };

  return (
    <main className="page">
      <div className="container">
        <section className="hero">
          <h1 className="brand">CineFlex</h1>
          <p className="subtitle">Next.js Netflix-style dashboard with local movie playback.</p>
        </section>

        {error ? <div className="error">{error}</div> : null}

        <section className="player">
          <h3 className="sectionTitle">Local Movie Player</h3>
          <div className="controls">
            <select className="select" value={localMovieName} onChange={(e) => setLocalMovieName(e.target.value)}>
              {localMovies.length ? (
                localMovies.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))
              ) : (
                <option value="">No movies found in my-movie</option>
              )}
            </select>
            <button className="btn" onClick={playLocalMovie} disabled={!localMovies.length}>Play Movie</button>
            <button className="btn secondaryBtn" onClick={loadLocalMovies}>Refresh List</button>
          </div>

          {player.sourceUrl ? (
            <video key={player.sourceUrl} controls className="localVideo" src={player.sourceUrl}>
              Your browser does not support video playback.
            </video>
          ) : (
            <p className="small">Select a movie and click Play Movie.</p>
          )}
        </section>

        <div className="tabs">
          <button className={`tabBtn ${activeTab === TABS.RECOMMEND ? "active" : ""}`} onClick={() => setActiveTab(TABS.RECOMMEND)}>
            Movie Recommendation
          </button>
          <button className={`tabBtn ${activeTab === TABS.TRENDING ? "active" : ""}`} onClick={() => setActiveTab(TABS.TRENDING)}>
            Trending Movies
          </button>
          <button
            className={`tabBtn ${activeTab === TABS.GENRE ? "active" : ""}`}
            onClick={() => {
              setActiveTab(TABS.GENRE);
              if (!genres.length) loadGenres();
            }}
          >
            Genre Movies
          </button>
        </div>

        {activeTab === TABS.RECOMMEND ? (
          <section className="panel">
            <div className="controls">
              <input
                className="input"
                value={selectedTitle}
                onChange={(e) => setSelectedTitle(e.target.value)}
                placeholder="Enter movie title (e.g. Avatar)"
              />
              <button className="btn" onClick={loadRecommendations}>Get Recommendations</button>
            </div>

            {selectedMovie ? <h3 className="sectionTitle">Selected: {selectedMovie.title}</h3> : null}
            <div className="grid">
              {selectedMovie ? <MovieCard movie={selectedMovie} /> : null}
              {recommendations.map((m) => (
                <MovieCard key={m.id} movie={m} />
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === TABS.TRENDING ? (
          <section className="panel">
            <div className="controls">
              <button className="btn" onClick={loadTrending}>Load Trending</button>
            </div>
            <div className="grid">
              {trending.map((m) => (
                <MovieCard key={m.id} movie={m} />
              ))}
            </div>
          </section>
        ) : null}

        {activeTab === TABS.GENRE ? (
          <section className="panel">
            <div className="controls">
              <select className="select" value={genreId} onChange={(e) => setGenreId(e.target.value)}>
                {genres.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
              <button className="btn" onClick={loadGenreMovies}>Show Genre Movies</button>
            </div>
            <div className="grid">
              {genreMovies.map((m) => (
                <MovieCard key={m.id} movie={m} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
