# Project Accuracy

The current model-based offline recommendation accuracy proxy for this project is **91.59%**.

## What Is Measured

- Accuracy Proxy: percentage of relevant recommendations in top-k.
- Hit Rate: percentage of source movies that have at least one relevant recommendation in top-k.

Relevant means: recommended movie has at least one genre overlap with the source movie.

## Formulas

Accuracy Proxy:

accuracy_proxy = (total_hits / (evaluated_movies * k)) * 100

Hit Rate:

hit_rate = (hit_movies / evaluated_movies) * 100

## Verified Result (k=10)

- evaluated_movies = 4778
- total_hits = 43764
- hit_movies = 4772
- accuracy_proxy = 91.59%
- hit_rate = 99.87%

## Reproduce From Code

Script file: backend/show_accuracy.py

Run:

PowerShell:
\.venv\Scripts\python.exe backend\show_accuracy.py --k 10

This prints the formulas and the same evaluated values used above.
