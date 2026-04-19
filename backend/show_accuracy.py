import argparse

from ml_api import movies, similarity, movie_genre_ids


def compute_accuracy_proxy(k=10):
    total_movies = len(movies)
    evaluated_movies = 0
    total_hits = 0
    hit_movies = 0

    for idx in range(total_movies):
        source_movie_id = int(movies.iloc[idx]["movie_id"])
        source_genres = set(movie_genre_ids(source_movie_id))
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
            rec_genres = set(movie_genre_ids(rec_movie_id))
            if source_genres.intersection(rec_genres):
                hits += 1

        evaluated_movies += 1
        total_hits += hits
        if hits > 0:
            hit_movies += 1

    accuracy_proxy = (total_hits / (evaluated_movies * max(k, 1)) * 100.0) if evaluated_movies else 0.0
    hit_rate = (hit_movies / evaluated_movies * 100.0) if evaluated_movies else 0.0

    return {
        "k": k,
        "evaluated_movies": evaluated_movies,
        "total_hits": total_hits,
        "accuracy_proxy": round(accuracy_proxy, 2),
        "hit_rate": round(hit_rate, 2),
    }


def main():
    parser = argparse.ArgumentParser(description="Compute model-based recommendation accuracy proxy.")
    parser.add_argument("--k", type=int, default=10, help="Top-k recommendations to evaluate")
    args = parser.parse_args()

    k = max(1, min(args.k, 20))
    result = compute_accuracy_proxy(k)

    print("Model-based recommendation accuracy calculation")
    print("Relevant recommendation rule: genre overlap with source movie")
    print("Formula: accuracy_proxy = (total_hits / (evaluated_movies * k)) * 100")
    print("Formula: hit_rate = (hit_movies / evaluated_movies) * 100")
    print(f"k = {result['k']}")
    print(f"evaluated_movies = {result['evaluated_movies']}")
    print(f"total_hits = {result['total_hits']}")
    print(f"hit_movies = {round((result['hit_rate'] / 100) * result['evaluated_movies'])}")
    print(f"accuracy_proxy = {result['accuracy_proxy']}%")
    print(f"hit_rate = {result['hit_rate']}%")


if __name__ == "__main__":
    main()
