# Quick Start Guide

## Setup

### 1. Optional: activate your virtual environment
```powershell
.\.venv\Scripts\Activate.ps1
```

### 2. Install backend dependencies
```powershell
pip install -r backend\requirements.txt
```

### 3. Install frontend dependencies if needed
```powershell
cd frontend\cineflex-react
npm install
cd ..\..
```

## Run The Project

### Terminal 1: start backend
```powershell
python backend\ml_api.py
```

Backend runs at `http://localhost:8000`

### Terminal 2: start frontend
```powershell
npm run dev
```

Frontend runs at `http://localhost:5173`

## Folder Categories

- `backend/` contains the Flask API, model builder, dependency files, and dataset/model assets.
- `frontend/cineflex-react/` contains the main React + Vite app.
- `frontend/cineflex-nextjs/` contains the alternate Next.js frontend.

## Troubleshooting

### Backend issues
```powershell
pip install -r backend\requirements.txt
```

### Frontend issues
```powershell
cd frontend\cineflex-react
npm install
npm run dev
```

### Port already in use
- Change the backend port in `backend/ml_api.py`
- Vite will usually offer the next free frontend port automatically
