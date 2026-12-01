import os
from pathlib import Path
from dotenv import load_dotenv
import pymysql
from pymysql.cursors import DictCursor

# Load shared credentials from server/.env without hardcoding secrets
ROOT_DIR = Path(__file__).resolve().parent.parent
SERVER_ENV = ROOT_DIR / "server" / ".env"
AI_ENV = Path(__file__).resolve().parent / ".env"

if SERVER_ENV.exists():
    load_dotenv(SERVER_ENV)
if AI_ENV.exists():
    load_dotenv(AI_ENV, override=True)


def get_connection():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "shetrade"),
        cursorclass=DictCursor,
        autocommit=True,
        charset="utf8mb4",
    )


def get_paths():
    return {
        "root": ROOT_DIR,
        "public_images": ROOT_DIR / "shetrade-web" / "public",
        "server_uploads": ROOT_DIR / "server" / "uploads",
    }
