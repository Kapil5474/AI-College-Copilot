import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")
UPLOADS = ROOT / "uploads"
UPLOADS.mkdir(exist_ok=True)
DB_URL = os.getenv("DB_URL", f"sqlite:///{(ROOT / 'copilot.db').as_posix()}")
API_KEY = os.getenv("LLM_API_KEY", "").strip()
BASE_URL = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")
MAX_PDF = 10 * 1024 * 1024
