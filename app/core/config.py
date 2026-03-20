import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres")
AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "https://5fc8-51-158-205-252.ngrok-free.app/drop_json")
