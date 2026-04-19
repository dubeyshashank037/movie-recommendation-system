# Ciniflix React JS

Netflix-style movie UI in pure React JS (Vite).

## Features
- Movie recommendations by title
- Trending movies
- Genre-based discovery
- Local movie player from the project `my-movie` folder

## Run
```powershell
cd ..
pip install -r requirements-ml-api.txt
python ml_api.py

# open a new terminal
cd cineflex-react
copy .env.example .env
npm install
npm run dev
```

Open http://localhost:5173

## Notes
- API key is read from `VITE_TMDB_API_KEY`.
- ML recommendations are served by `ml_api.py` using `movie_list.pkl` and `similarity.pkl`.
- ML API URL is set by `VITE_ML_API_URL`.
