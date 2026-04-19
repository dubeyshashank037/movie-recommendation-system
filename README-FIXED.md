# Movie Recommender System

## Reorganized Structure

The project is now split clearly into backend and frontend sections:

- `backend/` for Python, Flask, ML files, datasets, and dependency files
- `frontend/cineflex-react/` for the main React app
- `frontend/cineflex-nextjs/` for the alternate Next.js app

## How To Run

### Backend
```powershell
python backend\ml_api.py
```

### Frontend
```powershell
npm run dev
```

## Helpful Files

- `start-backend.bat`
- `start-frontend.bat`
- `backend/ml_api.py`
- `backend/model.py`
- `frontend/cineflex-react/src/App.jsx`

## Notes

- Backend default URL: `http://127.0.0.1:8000`
- Frontend default URL: `http://localhost:5173`
- Root frontend commands are forwarded through the root `package.json`
