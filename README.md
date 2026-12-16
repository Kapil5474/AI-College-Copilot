# AI College Copilot

A local-first student productivity and learning platform built with FastAPI, SQLite, vanilla JavaScript, Bootstrap and Chart.js.

## Features
- Student dashboard with activity and quiz charts
- Login, registration and logout
- AI study assistant (configure an LLM API key for live AI)
- PDF notes library, preview and summaries
- MCQ generation and quiz history
- Study planner with task tracking
- Courses marketplace with per-user course enrollment
- PYQ Analyzer for text-based PDF papers: extracts question-like lines and estimates keyword frequency
- Performance analytics based on the user's saved activity and quiz results
- Responsive landing page with clearly labelled illustrative testimonial previews
- Dark/light theme

## Requirements
- Python 3.10+
- Internet connection for CDN-hosted Bootstrap, fonts and Chart.js (the app itself runs locally)

## Setup (Windows PowerShell)
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn backend.main:app --reload
```
Open http://127.0.0.1:8000

## AI configuration
Edit `.env` and set `LLM_API_KEY`. Optionally configure `LLM_BASE_URL` and `LLM_MODEL`. Never commit `.env`; it is ignored by Git. Without an API key, AI chat and AI-generated content show demo/setup behavior; the course catalogue, enrollment, PDF extraction, PYQ keyword analysis, planner and analytics remain usable.

## PYQ Analyzer notes
Upload a text-based PDF (up to 10 MB). Scanned/image-only PDFs are not supported by the current text extractor. The analyzer lists question-like lines and estimates keyword frequency within each uploaded paper. It does not claim cross-year repetition unless you compare multiple uploaded papers yourself.

## Tests
```powershell
pytest -q
```

## GitHub
```powershell
git init
git add .
git commit -m "Build AI College Copilot"
git branch -M main
git remote add origin YOUR_GITHUB_REPOSITORY_URL
git push -u origin main
```
