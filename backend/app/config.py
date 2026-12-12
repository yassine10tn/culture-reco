import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
CHROMA_DIR = BASE_DIR / "chroma_db"

load_dotenv(BASE_DIR / ".env")

MOVIES_CSV = DATA_DIR / "movies_clean.csv"
COLLECTION_NAME = "movies"
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"

# --- LLM (Gemini) ---
_key = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_API_KEY = "" if _key in ("", "PUT_YOUR_KEY_HERE") else _key
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()

# --- Securite / JWT ---
SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-me")
ALGORITHM = "HS256"
ACCESS_TOKEN_MINUTES = 120

# --- Base de donnees (users + feedbacks) ---
DATABASE_URL = f"sqlite:///{BASE_DIR / 'app.sqlite'}"