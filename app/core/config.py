import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres")
AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "https://f6b9-110-172-145-226.ngrok-free.app/drop_json")
