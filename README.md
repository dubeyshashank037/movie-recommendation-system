# Movie Recommender System

This workspace is now organized into separate backend and frontend folders.

## Backend

Location:
- [backend/](backend)

Main backend files:
- [backend/ml_api.py](backend/ml_api.py)
- [backend/model.py](backend/model.py)
- [backend/requirements.txt](backend/requirements.txt)
- [backend/requirements-ml-api.txt](backend/requirements-ml-api.txt)

Backend data files:
- `backend/movie_list.pkl`
- `backend/similarity.pkl`
- `backend/tmdb_5000_movies.csv`
- `backend/tmdb_5000_credits.csv`

What it does:
- Serves the ML recommendation API
- Provides movie title suggestions
- Proxies TMDB requests with local fallback data
- Exposes an offline recommendation metric at `/api/metrics`

Run backend:

```powershell
Set-Location c:\Users\ASUS\OneDrive\Desktop\movie-recommender-system-tmdb-dataset-main
python backend\ml_api.py
```

## Accuracy / Evaluation

The recommender is a content-based model, so it does not have a true classification accuracy like a supervised classifier. Instead, the project now exposes an offline accuracy proxy based on genre overlap in the top-k recommendations.

Example endpoint:

```powershell
Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:8000/api/metrics?k=10" | Select-Object -ExpandProperty Content
```

The response includes:
- `accuracy_proxy`: average percentage of top-k recommendations that share at least one genre with the source movie
- `hit_rate`: percentage of evaluated movies with at least one genre-matching recommendation
- `evaluated_movies`: number of movies used in the calculation

## Frontend

Location:
- [frontend/](frontend)

Frontend apps:
- [frontend/cineflex-react/](frontend/cineflex-react)
- [frontend/cineflex-nextjs/](frontend/cineflex-nextjs)

What it does:
- Shows the movie UI in the browser
- Calls the backend recommendation and TMDB proxy endpoints

Run frontend:

```powershell
Set-Location c:\Users\ASUS\OneDrive\Desktop\movie-recommender-system-tmdb-dataset-main
npm run dev
```

## Project Layout

- Backend API: [backend/ml_api.py](backend/ml_api.py)
- Backend model builder: [backend/model.py](backend/model.py)
- Frontend React app: [frontend/cineflex-react/](frontend/cineflex-react)
- Frontend Next.js app: [frontend/cineflex-nextjs/](frontend/cineflex-nextjs)

## Notes

- The backend runs on `http://127.0.0.1:8000`
- The React frontend usually runs on `http://localhost:5173`
- The root `package.json` forwards frontend commands into `frontend/cineflex-react`
