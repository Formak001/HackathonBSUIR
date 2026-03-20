import os

from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

API_KEY = os.getenv("OPENAI_API_KEY")

_client: OpenAI | None = None


def get_client() -> OpenAI:
    global _client

    if _client is None:
        if not API_KEY:
            raise RuntimeError("OPENAI_API_KEY is not set")

        _client = OpenAI(api_key=API_KEY)

    return _client


def get_int_env(name: str, default: int) -> int:
    value = os.getenv(name)
    if value is None:
        return default

    try:
        return int(value)
    except ValueError:
        return default


ANALYSIS_MODEL = os.getenv("OPENAI_ANALYSIS_MODEL", "gpt-5-mini")
ANALYSIS_REASONING_EFFORT = os.getenv("OPENAI_ANALYSIS_REASONING_EFFORT", "low")
ANALYSIS_VERBOSITY = os.getenv("OPENAI_ANALYSIS_VERBOSITY", "low")
ANALYSIS_MAX_COMPLETION_TOKENS = get_int_env(
    "OPENAI_ANALYSIS_MAX_COMPLETION_TOKENS",
    4000,
)

CHAT_MODEL = os.getenv("OPENAI_CHAT_MODEL", "gpt-4o-mini")
CHAT_MAX_COMPLETION_TOKENS = get_int_env("OPENAI_CHAT_MAX_COMPLETION_TOKENS", 500)
