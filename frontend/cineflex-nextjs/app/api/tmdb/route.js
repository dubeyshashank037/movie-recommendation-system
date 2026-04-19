import { NextResponse } from "next/server";

const TMDB_BASE = "https://api.themoviedb.org/3";

async function tmdb(path, params = {}) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {
    throw new Error("TMDB_API_KEY is missing in environment.");
  }

  const query = new URLSearchParams({
    api_key: apiKey,
    language: "en-US",
    ...params
  });

  const res = await fetch(`${TMDB_BASE}${path}?${query.toString()}`, {
    next: { revalidate: 120 }
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`TMDB error ${res.status}: ${body}`);
  }

  return res.json();
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");

  try {
    if (type === "trending") {
      const data = await tmdb("/trending/movie/week");
      return NextResponse.json(data);
    }

    if (type === "genres") {
      const data = await tmdb("/genre/movie/list");
      return NextResponse.json(data);
    }

    if (type === "search") {
      const query = searchParams.get("query") || "";
      const data = await tmdb("/search/movie", { query, include_adult: "false", page: "1" });
      return NextResponse.json(data);
    }

    if (type === "recommendations") {
      const movieId = searchParams.get("movieId");
      const data = await tmdb(`/movie/${movieId}/recommendations`, { page: "1" });
      return NextResponse.json(data);
    }

    if (type === "details") {
      const movieId = searchParams.get("movieId");
      const data = await tmdb(`/movie/${movieId}`);
      return NextResponse.json(data);
    }

    if (type === "videos") {
      const movieId = searchParams.get("movieId");
      const data = await tmdb(`/movie/${movieId}/videos`);
      return NextResponse.json(data);
    }

    if (type === "discoverByGenre") {
      const genreId = searchParams.get("genreId");
      const data = await tmdb("/discover/movie", {
        with_genres: genreId,
        sort_by: "popularity.desc",
        include_adult: "false",
        page: "1"
      });
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: "Unknown type" }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
