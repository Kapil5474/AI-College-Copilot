from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from . import auth
from .config import ROOT
from .database import init_db
from .routes import study

init_db()
app = FastAPI(title="AI College Copilot")
app.include_router(auth.router)
app.include_router(study.router)
app.mount("/", StaticFiles(directory=ROOT / "frontend", html=True), name="frontend")
