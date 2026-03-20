import os
from urllib.parse import urlsplit, urlunsplit

from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/postgres")
AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8001")
AI_REQUEST_TIMEOUT = float(os.getenv("AI_REQUEST_TIMEOUT", "300.0"))


def _get_ai_service_base_url(raw_url: str) -> str:
    parsed = urlsplit(raw_url.rstrip("/"))
    path_parts = [part for part in parsed.path.split("/") if part]

    if path_parts and path_parts[-1] in {"drop_json", "chat", "add_lpa", "doc_report"}:
        path_parts = path_parts[:-1]

    normalized_path = f"/{'/'.join(path_parts)}" if path_parts else ""
    return urlunsplit((parsed.scheme, parsed.netloc, normalized_path, "", "")).rstrip("/")


AI_SERVICE_BASE_URL = _get_ai_service_base_url(AI_SERVICE_URL)


def build_ai_service_url(path: str) -> str:
    normalized_path = path if path.startswith("/") else f"/{path}"
    return f"{AI_SERVICE_BASE_URL}{normalized_path}"


AI_DROP_JSON_URL = build_ai_service_url("/drop_json")
AI_ADD_LPA_URL = build_ai_service_url("/add_lpa")
AI_CHAT_URL = build_ai_service_url("/chat")
AI_DOC_REPORT_URL = build_ai_service_url("/doc_report")
