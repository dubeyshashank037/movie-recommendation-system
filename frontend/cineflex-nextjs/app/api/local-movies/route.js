import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

const VIDEO_EXTENSIONS = new Set([".mp4", ".mkv", ".webm", ".mov", ".avi", ".m4v"]);

function moviesDir() {
  return path.resolve(process.cwd(), "..", "..", "my-movie");
}

function toMimeType(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".mp4" || ext === ".m4v") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".avi") return "video/x-msvideo";
  if (ext === ".mkv") return "video/x-matroska";
  return "application/octet-stream";
}

function listMovies() {
  const dir = moviesDir();
  if (!fs.existsSync(dir)) {
    return [];
  }

  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => VIDEO_EXTENSIONS.has(path.extname(name).toLowerCase()))
    .sort((a, b) => a.localeCompare(b));
}

function safeFilePath(fileName) {
  const safeName = path.basename(fileName);
  if (!safeName || safeName !== fileName) {
    return null;
  }
  return path.join(moviesDir(), safeName);
}

function parseRange(rangeHeader, totalSize) {
  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader || "");
  if (!match) return null;

  const start = match[1] ? Number.parseInt(match[1], 10) : 0;
  const end = match[2] ? Number.parseInt(match[2], 10) : totalSize - 1;

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || end >= totalSize) {
    return null;
  }

  return { start, end };
}

function streamMovie(request, fileName) {
  const filePath = safeFilePath(fileName);
  if (!filePath || !fs.existsSync(filePath)) {
    return new Response(JSON.stringify({ error: "Movie file not found." }), {
      status: 404,
      headers: { "Content-Type": "application/json" }
    });
  }

  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const mime = toMimeType(fileName);
  const range = parseRange(request.headers.get("range"), totalSize);

  if (range) {
    const { start, end } = range;
    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(filePath, { start, end });

    return new Response(stream.readableWebStream(), {
      status: 206,
      headers: {
        "Content-Type": mime,
        "Accept-Ranges": "bytes",
        "Content-Length": String(chunkSize),
        "Content-Range": `bytes ${start}-${end}/${totalSize}`
      }
    });
  }

  const stream = fs.createReadStream(filePath);
  return new Response(stream.readableWebStream(), {
    headers: {
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "Content-Length": String(totalSize)
    }
  });
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "list";

  try {
    if (action === "list") {
      return Response.json({ results: listMovies() });
    }

    if (action === "stream") {
      const name = searchParams.get("name") || "";
      if (!name) {
        return Response.json({ error: "Missing movie name." }, { status: 400 });
      }
      return streamMovie(request, name);
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message || "Unexpected error." }, { status: 500 });
  }
}