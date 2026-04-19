import { useEffect, useMemo, useRef, useState } from "react";

const API_KEY = import.meta.env.VITE_TMDB_API_KEY || "";
const BASE_URL = "https://api.themoviedb.org/3";
const ML_API_URL = import.meta.env.VITE_ML_API_URL || "http://127.0.0.1:8000";

const TABS = {
  RECOMMEND: "recommend",
  TRENDING: "trending",
  GENRE: "genre",
  LIBRARY: "library"
};

const CUSTOM_MOVIES_STORAGE_KEY = "cineflix_custom_movies";

const DEMO_MOVIES = [
  {
    id: "demo-bunny",
    title: "Big Buck Bunny",
    name: "Big Buck Bunny",
    year: "2008",
    genreText: "Animation, Comedy",
    overview: "Open movie by Blender Foundation.",
    poster_path: "https://peach.blender.org/wp-content/uploads/title_anouncement.jpg?x11217",
    vote_average: null,
    watchUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    trailerUrl: "",
    trailerKey: ""
  },
  {
    id: "demo-sintel",
    title: "Sintel",
    name: "Sintel",
    year: "2010",
    genreText: "Animation, Fantasy",
    overview: "Open short film by Blender Foundation.",
    poster_path: "https://download.blender.org/durian/trailer/sintel_trailer-480p.jpg",
    vote_average: null,
    watchUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    trailerUrl: "",
    trailerKey: ""
  },
  {
    id: "demo-elephants",
    title: "Elephants Dream",
    name: "Elephants Dream",
    year: "2006",
    genreText: "Animation, Sci-Fi",
    overview: "Open movie short by Blender Foundation.",
    poster_path: "https://orange.blender.org/wp-content/themes/orange/images/media/gallery/ed/ed_poster.jpg",
    vote_average: null,
    watchUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    trailerUrl: "",
    trailerKey: ""
  },
  {
    id: "demo-titanic",
    title: "Titanic",
    name: "Titanic",
    year: "1997",
    genreText: "Drama, Romance",
    overview: "A seventeen-year-old aristocrat falls in love with a kind but poor artist aboard the luxurious, ill-fated R.M.S. Titanic.",
    poster_path: "https://m.media-amazon.com/images/M/MV5BMDdmZGU3NDQtY2E5My00ZDZhLTg1OTUtMThhYjc5YjI4MzA1XkEyXkFqcGdeQXVyNTA4NzgyNzA@._V1_SX300.jpg",
    vote_average: 7.8,
    watchUrl: "",
    trailerUrl: "",
    trailerKey: ""
  },
  {
    id: "demo-avatar",
    title: "Avatar",
    name: "Avatar",
    year: "2009",
    genreText: "Sci-Fi, Action",
    overview: "A paraplegic Marine dispatched to the moon Pandora on a unique mission becomes torn between following his orders and protecting the world he feels is his home.",
    poster_path: "https://m.media-amazon.com/images/M/MV5BMTU2NjcwNDkxOF5BMl5BanBnXkFtZTcwNzU5MzEyMQ@@._V1_SX300.jpg",
    vote_average: 7.8,
    watchUrl: "",
    trailerUrl: "",
    trailerKey: ""
  },
  {
    id: "demo-pirates-at-worlds-end",
    title: "Pirates of the Caribbean: At World's End",
    name: "Pirates of the Caribbean: At World's End",
    year: "2007",
    genreText: "Adventure, Fantasy",
    overview: "Captain Barbossa, Will Turner, and Elizabeth Swann sail off the edge of the map to rescue Jack Sparrow.",
    poster_path: "https://m.media-amazon.com/images/M/MV5BNjRlNzRkZjUtMTk1MS00OTk1LWE3NzEtYzE2ZDU2MTZiZTE3XkEyXkFqcGdeQXVyNTIzOTk5ODM@._V1_SX300.jpg",
    vote_average: 7.1,
    watchUrl: "",
    trailerUrl: "",
    trailerKey: ""
  }
];

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    const data = await response.json();
    return { response, data };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Request timeout after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function tmdb(path, params = {}) {
  const proxyQuery = new URLSearchParams({ path, ...params });
  const proxyUrl = `${ML_API_URL}/api/tmdb?${proxyQuery.toString()}`;

  try {
    const { response: proxyRes, data: proxyData } = await fetchJsonWithTimeout(proxyUrl, {}, 20000);
    if (!proxyRes.ok) {
      throw new Error(proxyData.status_message || proxyData.error || "TMDB proxy request failed");
    }
    return proxyData;
  } catch (proxyError) {
    if (!API_KEY) {
      throw new Error(
        `Cannot reach backend TMDB proxy at ${ML_API_URL}. Start backend with: python backend/ml_api.py`
      );
    }

    try {
      const query = new URLSearchParams({ api_key: API_KEY, language: "en-US", ...params });
      const directUrl = `${BASE_URL}${path}?${query.toString()}`;
      const { response: res, data } = await fetchJsonWithTimeout(directUrl, {}, 15000);
      if (!res.ok) {
        throw new Error(data.status_message || "TMDB request failed");
      }
      return data;
    } catch {
      throw new Error(
        proxyError?.message ||
        `TMDB proxy is unreachable at ${ML_API_URL}. Start backend with: python backend/ml_api.py`
      );
    }
  }
}

async function mlApi(path, params = {}) {
  const query = new URLSearchParams(params);
  const url = `${ML_API_URL}${path}${query.toString() ? `?${query.toString()}` : ""}`;
  try {
    const { response: res, data } = await fetchJsonWithTimeout(url, {}, 20000);
    if (!res.ok) throw new Error(data.error || "ML API request failed");
    return data;
  } catch {
    throw new Error(`Cannot reach ML API at ${ML_API_URL}. Start backend with: python backend/ml_api.py`);
  }
}

function toPoster(path) {
  if (!path) return "https://dummyimage.com/500x750/1e293b/ffffff&text=CINIFLIX";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `https://image.tmdb.org/t/p/w500${path}`;
}

function pickYouTubeTrailer(videos = []) {
  const order = ["Trailer", "Teaser", "Clip"];
  for (const type of order) {
    for (const v of videos) {
      if (v.site === "YouTube" && v.type === type && v.key) return v.key;
    }
  }
  return "";
}

function parseYouTubeKey(urlOrKey = "") {
  const value = (urlOrKey || "").trim();
  if (!value) return "";

  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) return value;

  try {
    const url = new URL(value);

    if (url.hostname.includes("youtu.be")) {
      return url.pathname.replace("/", "").trim();
    }

    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v) return v.trim();

      const parts = url.pathname.split("/").filter(Boolean);
      const embedIndex = parts.findIndex((p) => p === "embed");
      if (embedIndex >= 0 && parts[embedIndex + 1]) {
        return parts[embedIndex + 1].trim();
      }
    }
  } catch {
    return "";
  }

  return "";
}

function normalizeTitle(value = "") {
  return (value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanLocalFileTitle(fileName = "") {
  const baseName = fileName.replace(/\.[^/.]+$/, "");
  return baseName
    .replace(/[._-]+/g, " ")
    .replace(/\b(480p|720p|1080p|2160p|x264|x265|h264|h265|webrip|web dl|webdl|bluray|brrip|dvdrip|hdrip|yts|rarbg)\b/gi, " ")
    .replace(/\b(19|20)\d{2}\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueTitlesByNormalized(titles = [], limit = 8) {
  const seen = new Set();
  const merged = [];
  for (const rawTitle of titles) {
    const title = (rawTitle || "").trim();
    if (!title) continue;
    const key = normalizeTitle(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(title);
    if (merged.length >= limit) break;
  }
  return merged;
}

function findBestLocalFileMatch(query = "", files = []) {
  const normQuery = normalizeTitle(query);
  if (!normQuery || !files.length) return "";

  const candidates = files.map((fileName) => {
    const cleaned = cleanLocalFileTitle(fileName);
    const normalized = normalizeTitle(cleaned);
    const queryTokens = normQuery.split(" ").filter(Boolean);
    const fileTokens = normalized.split(" ").filter(Boolean);
    const matchedCount = queryTokens.filter((token) => fileTokens.includes(token)).length;
    const tokenScore = queryTokens.length ? matchedCount / queryTokens.length : 0;
    const containsScore = normalized.includes(normQuery) || normQuery.includes(normalized) ? 1 : 0;
    const score = containsScore ? 2 + tokenScore : tokenScore;
    return { fileName, normalized, score };
  });

  candidates.sort((a, b) => b.score - a.score);
  if (!candidates.length) return "";
  return candidates[0].score >= 0.6 ? candidates[0].fileName : "";
}

function fallbackMovieShape(movieId, title, extra = {}) {
  return {
    id: movieId || extra.id || 0,
    movie_id: movieId || extra.movie_id || 0,
    title: title || extra.title || extra.name || "Unknown",
    name: title || extra.title || extra.name || "Unknown",
    poster_path: extra.poster_path || null,
    vote_average: typeof extra.vote_average === "number" ? extra.vote_average : null,
    genreText: extra.genreText || "N/A",
    year: extra.year || "N/A",
    actors: extra.actors || "N/A",
    overview: extra.overview || "Synopsis not available."
  };
}

function formatTimeLabel(totalSeconds = 0) {
  const seconds = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function MovieCard({ movie, onClick }) {
  return (
    <article className="card">
      <button className="posterButton" onClick={() => onClick(movie)}>
        <img className="poster" src={toPoster(movie.poster_path)} alt={movie.title || movie.name} />
      </button>
      <div className="cardMeta">
        <h4 className="movieTitle">{movie.title || movie.name}</h4>
        <p>Rating: {typeof movie.vote_average === "number" ? movie.vote_average.toFixed(1) : "N/A"}</p>
        <p>Genre: {movie.genreText || "N/A"}</p>
      </div>
    </article>
  );
}

function SelectedMoviePanel({ movie, onPlay, onPlayByName }) {
  if (!movie) return null;

  const [movieNameInput, setMovieNameInput] = useState("");

  useEffect(() => {
    setMovieNameInput(movie.title || movie.name || "");
  }, [movie.id]);

  const handlePlayByName = () => {
    const fallbackTitle = movie.title || movie.name || "";
    onPlayByName((movieNameInput || fallbackTitle).trim());
  };

  return (
    <section className="selectedPanel">
      <div className="selectedPosterWrap">
        <button className="posterButton" onClick={() => onPlay(movie)}>
          <img className="poster selectedPoster" src={toPoster(movie.poster_path)} alt={movie.title || movie.name} />
        </button>
      </div>

      <div className="selectedDetails">
        <h2>{movie.title || movie.name}</h2>
        <button className="primaryPlayBtn" onClick={() => onPlay(movie)}>Play Trailer</button>
        <div className="quickPlayInline">
          <input
            value={movieNameInput}
            onChange={(e) => setMovieNameInput(e.target.value)}
            placeholder="Enter movie name and play"
          />
          <button className="ghost quickPlayBtn" onClick={handlePlayByName}>Play Movie</button>
        </div>
        <p><strong>Year:</strong> {movie.year || "N/A"}</p>
        <p><strong>Genre:</strong> {movie.genreText || "N/A"}</p>
        <p><strong>Actors:</strong> {movie.actors || "N/A"}</p>
        <p><strong>Rating:</strong> {typeof movie.vote_average === "number" ? movie.vote_average.toFixed(1) : "N/A"}</p>
        <p><strong>Synopsis:</strong></p>
        <p className="synopsis">{movie.overview || "Synopsis not available."}</p>
      </div>
    </section>
  );
}

export default function App() {
  const [tab, setTab] = useState(TABS.TRENDING);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [titleInput, setTitleInput] = useState("Avatar");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [recommendations, setRecommendations] = useState([]);

  const [trending, setTrending] = useState([]);

  const [genres, setGenres] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState("");
  const [genreMovies, setGenreMovies] = useState([]);

  const [customMovies, setCustomMovies] = useState([]);
  const [newMovie, setNewMovie] = useState({
    title: "",
    year: "",
    genreText: "",
    poster_path: "",
    overview: "",
    watchUrl: ""
  });

  const [player, setPlayer] = useState({ title: "", key: "", videoUrl: "", mode: "youtube" });
  const [localMovieFiles, setLocalMovieFiles] = useState([]);
  const [moviePosters, setMoviePosters] = useState({});
  const videoRef = useRef(null);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoVolume, setVideoVolume] = useState(1);
  const [videoPlaybackRate, setVideoPlaybackRate] = useState(1);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const visibleMovies = useMemo(() => {
    if (tab === TABS.RECOMMEND) return recommendations;
    if (tab === TABS.TRENDING) return trending;
    return genreMovies;
  }, [tab, recommendations, trending, genreMovies]);

  const genreNameMap = useMemo(() => {
    const map = new Map();
    genres.forEach((g) => map.set(g.id, g.name));
    return map;
  }, [genres]);

  const addGenreText = (movie) => {
    const names = (movie.genre_ids || []).map((id) => genreNameMap.get(id)).filter(Boolean);
    return { ...movie, genreText: names.join(", ") || "N/A" };
  };

  const ensureGenres = async () => {
    if (genres.length) return genres;
    const data = await tmdb("/genre/movie/list");
    setGenres(data.genres || []);
    if (!selectedGenre && data.genres?.[0]?.id) setSelectedGenre(String(data.genres[0].id));
    return data.genres || [];
  };

  const toGenreTextFromTmdb = (details) => {
    if (Array.isArray(details.genre_ids) && details.genre_ids.length) {
      const names = details.genre_ids.map((id) => genreNameMap.get(id)).filter(Boolean);
      if (names.length) return names.join(", ");
    }
    if (Array.isArray(details.genres) && details.genres.length) {
      const names = details.genres.map((g) => g.name).filter(Boolean);
      if (names.length) return names.join(", ");
    }
    return "N/A";
  };

  const fetchMovieByIdOrTitle = async (movieId, title, withCredits = false, fallbackData = {}) => {
    let details = null;

    if (movieId) {
      try {
        details = await tmdb(`/movie/${movieId}`, withCredits ? { append_to_response: "credits" } : {});
      } catch {
        details = null;
      }
    }

    if (!details && title) {
      const search = await tmdb("/search/movie", { query: title, include_adult: "false", page: 1 });
      const first = search.results?.[0];
      if (first?.id) {
        details = await tmdb(`/movie/${first.id}`, withCredits ? { append_to_response: "credits" } : {});
      }
    }

    if (!details) {
      return fallbackMovieShape(movieId, title, fallbackData);
    }

    const actors = withCredits
      ? (details.credits?.cast || [])
          .slice(0, 6)
          .map((a) => a.name)
          .filter(Boolean)
          .join(", ")
      : "N/A";

    return {
      ...details,
      genreText: toGenreTextFromTmdb(details),
      year: (details.release_date || "").slice(0, 4) || "N/A",
      actors: actors || "N/A"
    };
  };

  const loadRecommendations = async () => {
    setLoading(true);
    setError("");
    try {
      const normalizedQuery = normalizeTitle(titleInput);
      const customPool = [...customMovies, ...DEMO_MOVIES];
      const customMatch = customPool.find(
        (m) => normalizeTitle(m.title || m.name || "") === normalizedQuery
      ) || customPool.find(
        (m) => normalizeTitle(m.title || m.name || "").includes(normalizedQuery)
      );

      if (customMatch) {
        let posterPath = customMatch.poster_path || "";
        const shouldFetchPoster = !posterPath
          || posterPath.includes("m.media-amazon.com")
          || posterPath.includes("imdb");

        if (shouldFetchPoster) {
          const fetched = await fetchPosterByTitle(customMatch.title || customMatch.name, customMatch.id);
          posterPath = fetched || posterPath;
        }

        setSelectedMovie({
          ...customMatch,
          poster_path: posterPath,
          actors: customMatch.actors || "N/A",
          year: customMatch.year || "N/A",
          genreText: customMatch.genreText || "N/A",
          overview: customMatch.overview || "Synopsis not available."
        });

        try {
          const genreList = await ensureGenres();
          const localMap = new Map(genreList.map((g) => [g.id, g.name]));
          const search = await tmdb("/search/movie", {
            query: customMatch.title || customMatch.name,
            include_adult: "false",
            page: 1
          });
          const movie = search.results?.[0];
          if (movie?.id) {
            const rec = await tmdb(`/movie/${movie.id}/recommendations`, { page: 1 });
            const enrich = (m) => {
              const names = (m.genre_ids || []).map((id) => localMap.get(id)).filter(Boolean);
              return { ...m, genreText: names.join(", ") || "N/A" };
            };
            setRecommendations((rec.results || []).slice(0, 14).map(enrich));
          } else {
            setRecommendations([]);
          }
        } catch {
          setRecommendations([]);
        }

        setTab(TABS.RECOMMEND);
        return;
      }

      await ensureGenres();

      const mlResult = await mlApi("/api/recommendations", {
        title: titleInput,
        k: 14
      });

      const selected = await fetchMovieByIdOrTitle(
        mlResult.selected?.movie_id,
        mlResult.selected?.title,
        true
      );

      const recList = await Promise.all(
        (mlResult.recommendations || []).map((item) =>
          fetchMovieByIdOrTitle(item.movie_id, item.title, false, item)
        )
      );

      setSelectedMovie(selected);
      setRecommendations(recList);
      setTab(TABS.RECOMMEND);
    } catch (e) {
      // Fallback to TMDB recommendations when ML API is unreachable.
      const message = e.message || "Failed to load recommendations.";
      if (message.includes("Cannot reach ML API")) {
        try {
          const genreList = await ensureGenres();
          const localMap = new Map(genreList.map((g) => [g.id, g.name]));

          const search = await tmdb("/search/movie", { query: titleInput, include_adult: "false", page: 1 });
          const movie = search.results?.[0];
          if (!movie) throw new Error("Movie not found. Try another title.");

          const rec = await tmdb(`/movie/${movie.id}/recommendations`, { page: 1 });
          const enrich = (m) => {
            const names = (m.genre_ids || []).map((id) => localMap.get(id)).filter(Boolean);
            return { ...m, genreText: names.join(", ") || "N/A" };
          };

          const selected = await fetchMovieByIdOrTitle(movie.id, movie.title || movie.name, true);
          setSelectedMovie(selected || enrich(movie));
          setRecommendations((rec.results || []).slice(0, 14).map(enrich));
          setTab(TABS.RECOMMEND);
          setError("");
        } catch (fallbackError) {
          setError(fallbackError.message || message);
        }
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadTrending = async () => {
    setLoading(true);
    setError("");
    try {
      const genreList = await ensureGenres();
      const localMap = new Map(genreList.map((g) => [g.id, g.name]));
      const data = await tmdb("/trending/movie/week");
      const list = (data.results || []).slice(0, 18).map((m) => {
        const names = (m.genre_ids || []).map((id) => localMap.get(id)).filter(Boolean);
        return { ...m, genreText: names.join(", ") || "N/A" };
      });
      setTrending(list);
      setTab(TABS.TRENDING);
    } catch (e) {
      setError(e.message || "Failed to load trending movies.");
      setTrending([]);
    } finally {
      setLoading(false);
    }
  };

  const loadGenreMovies = async () => {
    if (!selectedGenre) return;
    setLoading(true);
    setError("");
    try {
      await ensureGenres();
      const data = await tmdb("/discover/movie", {
        with_genres: selectedGenre,
        sort_by: "popularity.desc",
        include_adult: "false",
        page: 1
      });
      setGenreMovies((data.results || []).slice(0, 18).map(addGenreText));
      setTab(TABS.GENRE);
    } catch (e) {
      setError(e.message || "Failed to load genre movies.");
      setGenreMovies([]);
    } finally {
      setLoading(false);
    }
  };

  const playTrailer = async (movie) => {
    setError("");

    // Check if movie has a saved trailer key first
    if (movie.trailerKey) {
      setPlayer({ title: movie.title || movie.name || "Movie", key: movie.trailerKey, videoUrl: "", mode: "youtube" });
      return;
    }

    setLoading(true);
    try {
      let key = "";
      const hasNumericId = /^\d+$/.test(String(movie.id || ""));

      if (hasNumericId) {
        const videos = await tmdb(`/movie/${movie.id}/videos`);
        key = pickYouTubeTrailer(videos.results || []);
      }

      if (!key) {
        const search = await tmdb("/search/movie", { query: movie.title || movie.name, include_adult: "false", page: 1 });
        const first = search.results?.[0];
        if (first?.id) {
          const fallbackVideos = await tmdb(`/movie/${first.id}/videos`);
          key = pickYouTubeTrailer(fallbackVideos.results || []);
        }
      }

      if (!key) {
        setError("Trailer not found for this movie.");
        return;
      }
      setPlayer({ title: movie.title || movie.name || "Trailer", key, videoUrl: "", mode: "youtube" });
    } catch (e) {
      setError(e.message || "Trailer failed to load.");
    } finally {
      setLoading(false);
    }
  };

  const toggleVideoPlayback = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      await video.play();
    } else {
      video.pause();
    }
  };

  const seekVideo = (deltaSeconds) => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = Math.min(Math.max(0, video.currentTime + deltaSeconds), video.duration || 0);
    video.currentTime = nextTime;
    setVideoCurrentTime(nextTime);
  };

  const handleSeekBarChange = (e) => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = Number(e.target.value) || 0;
    video.currentTime = nextTime;
    setVideoCurrentTime(nextTime);
  };

  const handleVolumeChange = (e) => {
    const video = videoRef.current;
    const nextVolume = Number(e.target.value);
    setVideoVolume(nextVolume);
    if (video) {
      video.volume = nextVolume;
    }
  };

  const handlePlaybackRateChange = (e) => {
    const video = videoRef.current;
    const nextRate = Number(e.target.value);
    setVideoPlaybackRate(nextRate);
    if (video) {
      video.playbackRate = nextRate;
    }
  };

  const openVideoFullscreen = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.requestFullscreen) {
      await video.requestFullscreen();
    }
  };

  const openMovieDetails = async (movie) => {
    try {
      const details = await fetchMovieByIdOrTitle(
        movie?.movie_id || movie?.id,
        movie?.title || movie?.name,
        true,
        movie || {}
      );
      setSelectedMovie(details);
    } catch {
      setSelectedMovie(movie || null);
    }
  };

  const playCustomMovie = (movie) => {
    setError("");

    if (movie.watchUrl) {
      const watchKey = parseYouTubeKey(movie.watchUrl);
      if (watchKey) {
        setPlayer({
          title: movie.title || movie.name || "Movie",
          key: watchKey,
          videoUrl: "",
          mode: "youtube"
        });
        return;
      }

      setPlayer({
        title: movie.title || movie.name || "Movie",
        key: "",
        videoUrl: movie.watchUrl,
        mode: "video"
      });
      return;
    }

    setError("Full movie source missing. Add Watch URL in My Movies section.");
  };

  const playMovieByName = async (query) => {
    const name = (query || "").trim();
    if (!name) {
      setError("Please enter a movie name.");
      return;
    }

    setError("");

    try {
      const normName = normalizeTitle(name);
      const pool = [...customMovies, ...DEMO_MOVIES];
      const localMovie = pool.find((m) => normalizeTitle(m.title || m.name || "") === normName)
        || pool.find((m) => normalizeTitle(m.title || m.name || "").includes(normName));

      if (localMovie?.watchUrl) {
        playCustomMovie(localMovie);
        return;
      }

      const localFileMatch = findBestLocalFileMatch(name, localMovieFiles);

      if (localFileMatch) {
        const streamUrl = `${ML_API_URL}/api/local-movies/stream?name=${encodeURIComponent(localFileMatch)}`;
        setPlayer({
          title: localFileMatch.replace(/\.[^/.]+$/, ""),
          key: "",
          videoUrl: streamUrl,
          mode: "video"
        });
        return;
      }

      setError("Full movie source not found for this title.");
    } catch (e) {
      setError(e.message || "Failed to play movie.");
    }
  };

  const handleMovieFieldChange = (field, value) => {
    setNewMovie((prev) => ({ ...prev, [field]: value }));
  };

  const addMovieToLibrary = (e) => {
    e.preventDefault();
    const title = newMovie.title.trim();
    if (!title) {
      setError("Please enter movie title.");
      return;
    }

    if (!newMovie.watchUrl.trim()) {
      setError("Please add Watch URL (direct video link). YouTube link input has been removed.");
      return;
    }

    const movie = {
      id: `custom-${Date.now()}`,
      title,
      name: title,
      year: newMovie.year.trim() || "N/A",
      genreText: newMovie.genreText.trim() || "N/A",
      overview: newMovie.overview.trim() || "Synopsis not available.",
      poster_path: newMovie.poster_path.trim() || null,
      vote_average: null,
      watchUrl: newMovie.watchUrl.trim()
    };

    setCustomMovies((prev) => [movie, ...prev]);
    setNewMovie({
      title: "",
      year: "",
      genreText: "",
      poster_path: "",
      overview: "",
      watchUrl: ""
    });
    setError("");
    setTab(TABS.LIBRARY);
  };

  const removeCustomMovie = (id) => {
    setCustomMovies((prev) => prev.filter((m) => m.id !== id));
  };

  const loadDemoMovies = () => {
    setCustomMovies(DEMO_MOVIES);
    setError("");
    setTab(TABS.LIBRARY);
  };

  const fetchPosterByTitle = async (title, movieId) => {
    if (!title) return null;

    const cacheKey = `${movieId || title}`;
    if (moviePosters[cacheKey]) return moviePosters[cacheKey];

    try {
      const data = await tmdb("/search/movie", { query: title, include_adult: "false", page: 1 });
      const first = data.results?.[0];
      if (first?.poster_path) {
        setMoviePosters((prev) => ({ ...prev, [cacheKey]: first.poster_path }));
        return first.poster_path;
      }
    } catch {
      // Silently fail, use fallback poster
    }
    return null;
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_MOVIES_STORAGE_KEY);
      if (!raw) {
        setCustomMovies(DEMO_MOVIES);
        return;
      }

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setCustomMovies(parsed.length ? parsed : DEMO_MOVIES);
      }
    } catch {
      setCustomMovies(DEMO_MOVIES);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_MOVIES_STORAGE_KEY, JSON.stringify(customMovies));
    } catch {
      // Ignore storage write errors in restricted browser mode.
    }
  }, [customMovies]);

  const loadLocalMovieFiles = async () => {
    try {
      const data = await mlApi("/api/local-movies");
      const files = data.results || [];
      setLocalMovieFiles(files);
    } catch (e) {
      setError(e.message || "Failed to load local movie files.");
    }
  };

  useEffect(() => {
    const query = titleInput.trim();
    if (query.length < 2 || tab !== TABS.RECOMMEND) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const data = await mlApi("/api/titles", {
          query,
          limit: 8
        });

        if (!cancelled) {
          const customTitles = customMovies
            .map((m) => m.title || m.name || "")
            .filter((title) => title.toLowerCase().includes(query.toLowerCase()));

          const localTitles = localMovieFiles
            .map((fileName) => cleanLocalFileTitle(fileName))
            .filter((title) => title.toLowerCase().includes(query.toLowerCase()));

          const merged = uniqueTitlesByNormalized(
            [...(localTitles || []), ...(customTitles || []), ...((data.results || []))],
            8
          );
          setSuggestions(merged);
          setShowSuggestions(true);
        }
      } catch {
        if (!cancelled) {
          const customTitles = customMovies
            .map((m) => m.title || m.name || "")
            .filter((title) => title.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);

          const localTitles = localMovieFiles
            .map((fileName) => cleanLocalFileTitle(fileName))
            .filter((title) => title.toLowerCase().includes(query.toLowerCase()))
            .slice(0, 8);

          setSuggestions(uniqueTitlesByNormalized([...(localTitles || []), ...(customTitles || [])], 8));
          setShowSuggestions(false);
        }
      } finally {
        if (!cancelled) {
          setSuggestionsLoading(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [titleInput, tab, customMovies, localMovieFiles]);

  const handleSelectSuggestion = (movieTitle) => {
    setTitleInput(movieTitle || "");
    setShowSuggestions(false);
  };

  useEffect(() => {
    if (tab === TABS.TRENDING && trending.length === 0 && !loading) {
      loadTrending();
    }
  }, [tab]);

  useEffect(() => {
    if (
      tab === TABS.RECOMMEND &&
      recommendations.length === 0 &&
      !selectedMovie &&
      !loading &&
      titleInput.trim().length > 0
    ) {
      loadRecommendations();
    }
  }, [tab]);

  useEffect(() => {
    if (
      tab === TABS.GENRE &&
      selectedGenre &&
      !loading
    ) {
      loadGenreMovies();
    }
  }, [tab, selectedGenre]);

  useEffect(() => {
    let cancelled = false;

    const fetchMissingPosters = async () => {
      for (const movie of customMovies) {
        const hasUnstablePoster = (movie.poster_path || "").includes("m.media-amazon.com")
          || (movie.poster_path || "").includes("imdb");

        if (!movie.poster_path || hasUnstablePoster) {
          const cacheKey = `${movie.id || movie.title}`;
          if (!moviePosters[cacheKey]) {
            await fetchPosterByTitle(movie.title || movie.name, movie.id);
          }
        }
      }
    };

    if (customMovies.length) {
      fetchMissingPosters();
    }
  }, [customMovies]);

  useEffect(() => {
    loadLocalMovieFiles();
  }, []);

  return (
    <main className="page">
      <div className="container">
        <header className="hero">
          <h1>CINIFLIX</h1>
        </header>

        {error ? <div className="alert error">{error}</div> : null}
        {loading ? <div className="alert">Loading movies. If this takes more than a few seconds, check that the backend is running.</div> : null}
        {(player.key || player.videoUrl) ? (
          <section className="modalOverlay" onClick={() => setPlayer({ title: "", key: "", videoUrl: "", mode: "youtube" })}>
            <div className="player modalPlayer" onClick={(e) => e.stopPropagation()}>
              <div className="playerHead">
                <h3>Now Playing: {player.title}</h3>
                <button className="ghost" onClick={() => setPlayer({ title: "", key: "", videoUrl: "", mode: "youtube" })}>Close</button>
              </div>
              {player.mode === "youtube" && player.key ? (
                <iframe
                  src={`https://www.youtube.com/embed/${player.key}?autoplay=1&rel=0`}
                  title={player.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : null}
              {player.mode === "video" && player.videoUrl ? (
                <>
                  <video
                    ref={videoRef}
                    className="videoPlayer"
                    src={player.videoUrl}
                    autoPlay
                    onLoadedMetadata={(e) => {
                      const element = e.currentTarget;
                      setVideoDuration(element.duration || 0);
                      setVideoCurrentTime(element.currentTime || 0);
                      element.volume = videoVolume;
                      element.playbackRate = videoPlaybackRate;
                    }}
                    onTimeUpdate={(e) => setVideoCurrentTime(e.currentTarget.currentTime || 0)}
                    onPlay={() => setVideoPlaying(true)}
                    onPause={() => setVideoPlaying(false)}
                  >
                    Your browser does not support the video tag.
                  </video>
                  <div className="videoControls">
                    <div className="videoControlsRow">
                      <button type="button" className="ghost" onClick={toggleVideoPlayback}>
                        {videoPlaying ? "Pause" : "Play"}
                      </button>
                      <button type="button" className="ghost" onClick={() => seekVideo(-10)}>
                        -10s
                      </button>
                      <button type="button" className="ghost" onClick={() => seekVideo(10)}>
                        +10s
                      </button>
                      <button type="button" className="ghost" onClick={openVideoFullscreen}>
                        Fullscreen
                      </button>
                    </div>
                    <div className="videoControlsRow timelineRow">
                      <span>{formatTimeLabel(videoCurrentTime)}</span>
                      <input
                        type="range"
                        min="0"
                        max={Math.max(1, videoDuration)}
                        step="0.1"
                        value={Math.min(videoCurrentTime, Math.max(1, videoDuration))}
                        onChange={handleSeekBarChange}
                      />
                      <span>{formatTimeLabel(videoDuration)}</span>
                    </div>
                    <div className="videoControlsRow">
                      <label>
                        Volume
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={videoVolume}
                          onChange={handleVolumeChange}
                        />
                      </label>
                      <label>
                        Speed
                        <select value={videoPlaybackRate} onChange={handlePlaybackRateChange}>
                          <option value="0.5">0.5x</option>
                          <option value="0.75">0.75x</option>
                          <option value="1">1x</option>
                          <option value="1.25">1.25x</option>
                          <option value="1.5">1.5x</option>
                          <option value="2">2x</option>
                        </select>
                      </label>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </section>
        ) : null}

        <nav className="tabs">
          <button className={tab === TABS.RECOMMEND ? "active" : ""} onClick={() => setTab(TABS.RECOMMEND)}>Movie Recommendation</button>
          <button className={tab === TABS.TRENDING ? "active" : ""} onClick={() => setTab(TABS.TRENDING)}>Trending Movies</button>
          <button
            className={tab === TABS.GENRE ? "active" : ""}
            onClick={async () => {
              setTab(TABS.GENRE);
              if (!genres.length) await ensureGenres();
            }}
          >
            Genre Movies
          </button>
        </nav>

        {tab === TABS.RECOMMEND ? (
          <section className="panel">
            <div className="controls">
              <div className="searchWrap">
                <input
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length) setShowSuggestions(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowSuggestions(false), 150);
                  }}
                  placeholder="Enter movie title"
                />
                {showSuggestions ? (
                  <div className="suggestions">
                    {suggestionsLoading ? <div className="suggestionItem muted">Searching...</div> : null}
                    {!suggestionsLoading && suggestions.length === 0 ? (
                      <div className="suggestionItem muted">No matching movies</div>
                    ) : null}
                    {!suggestionsLoading
                      ? suggestions.map((movieTitle, idx) => (
                          <button
                            type="button"
                            key={`${movieTitle}-${idx}`}
                            className="suggestionItem"
                            onMouseDown={() => handleSelectSuggestion(movieTitle)}
                          >
                            <span>{movieTitle}</span>
                          </button>
                        ))
                      : null}
                  </div>
                ) : null}
              </div>
              <button onClick={loadRecommendations}>Get Recommendations</button>
            </div>

            {selectedMovie ? (
              <>
                <h3 className="sectionTitle">Selected Movie</h3>
                <SelectedMoviePanel movie={selectedMovie} onPlay={playTrailer} onPlayByName={playMovieByName} />
              </>
            ) : null}

            {recommendations.length ? (
              <>
                <h3 className="sectionTitle">Top Recommendations</h3>
                <div className="grid">
                  {recommendations.map((m) => (
                    <MovieCard key={m.id} movie={m} onClick={openMovieDetails} />
                  ))}
                </div>
              </>
            ) : null}

            {!loading && selectedMovie && recommendations.length === 0 ? (
              <div className="alert">No recommendations were found for this movie.</div>
            ) : null}
          </section>
        ) : null}

        {tab === TABS.TRENDING ? (
          <section className="panel">
            <h3 className="sectionTitle">Trending Movies This Week</h3>
            <div className="grid">
              {trending.map((m) => (
                <MovieCard key={m.id} movie={m} onClick={playTrailer} />
              ))}
            </div>
            {!loading && trending.length === 0 ? (
              <div className="alert">No trending movies could be loaded right now.</div>
            ) : null}
          </section>
        ) : null}

        {tab === TABS.GENRE ? (
          <section className="panel">
            <div className="controls">
              <select value={selectedGenre} onChange={(e) => setSelectedGenre(e.target.value)}>
                {genres.map((g) => (
                  <option value={g.id} key={g.id}>{g.name}</option>
                ))}
              </select>
              <button onClick={loadGenreMovies}>Show Genre Movies</button>
            </div>
            <div className="grid">
              {genreMovies.map((m) => (
                <MovieCard key={m.id} movie={m} onClick={playTrailer} />
              ))}
            </div>
            {!loading && genreMovies.length === 0 ? (
              <div className="alert">No movies found for the selected genre.</div>
            ) : null}
          </section>
        ) : null}

        {visibleMovies.length === 0 && tab !== TABS.RECOMMEND && !loading ? (
          <div className="alert">No movies loaded yet. Use the action button above.</div>
        ) : null}
      </div>
    </main>
  );
}
