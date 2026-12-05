# UPSC Command Centre

A personal UPSC + APPSC Group 1 preparation tracker.

## Included
- Overview dashboard with syllabus progress, study hours, daily target completion and exam countdowns.
- Topic-wise syllabus tracker with status and exam mapping (UPSC, APPSC, or both).
- Daily study log with hours, MCQs, answer writing and notes.
- Daily/weekly task planner.
- Revision queue with due-date tracking.
- Mock-test log with automatic score and accuracy calculation.
- Basic analytics and APPSC-specific tracking.
- SQLite persistence through FastAPI.

## Requirements
- Node.js 18+
- Python 3.10+

## Run on Windows

### 1. Start the backend
Open PowerShell in the project folder:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload
```

Backend: http://127.0.0.1:8000  
API docs: http://127.0.0.1:8000/docs

### 2. Start the frontend
Open a second PowerShell window:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

## First-time setup
1. Open Settings in the app and enter the official exam dates when they are announced/confirmed.
2. Review the starter syllabus and add/remove topics to match your books and study plan.
3. Set a realistic daily study-hour target.
4. Log study sessions daily. Progress percentages are calculated from topic statuses.
5. Record mock tests using the score fields; the app calculates the score using the entered marking scheme.

## Data
All records are stored in `backend/tracker.db` (SQLite). Back up this file regularly.
The app is intended for personal preparation management. It does not predict selection or replace official UPSC/APPSC notifications and syllabi.
