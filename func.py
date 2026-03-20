import json
from json import JSONDecodeError

from openai_config import (
    ANALYSIS_MAX_COMPLETION_TOKENS,
    ANALYSIS_MODEL,
    ANALYSIS_REASONING_EFFORT,
    ANALYSIS_VERBOSITY,
    get_client,
)
# from rag import RAG

# rag = RAG()
#
# def get_info(query: str) -> str:
#     return rag.search(query)

ANALYSIS_RESPONSE_FORMAT = {
    "type": "json_schema",
    "json_schema": {
        "name": "lpa_analysis",
        "strict": True,
        "schema": {
            "type": "object",
            "properties": {
                "comment": {"type": "string"},
                "links": {"type": "string"},
                "changes": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "old": {"type": "string"},
                            "new": {"type": "string"},
                            "type": {
                                "type": "string",
                                "enum": ["green", "yellow", "red"],
                            },
                            "comment": {"type": "string"},
                        },
                        "required": ["old", "new", "type", "comment"],
                        "additionalProperties": False,
                    },
                },
            },
            "required": ["comment", "links", "changes"],
            "additionalProperties": False,
        },
    },
}

def ask_gpt(mess: list) -> str:
    response = get_client().chat.completions.create(
        model=ANALYSIS_MODEL,
        messages=mess,
        max_completion_tokens=ANALYSIS_MAX_COMPLETION_TOKENS,
        reasoning_effort=ANALYSIS_REASONING_EFFORT,
        verbosity=ANALYSIS_VERBOSITY,
        response_format=ANALYSIS_RESPONSE_FORMAT,
    )

    choice = response.choices[0]
    content = choice.message.content

    if choice.finish_reason == "length":
        raise ValueError(
            "OpenAI response was truncated. Increase OPENAI_ANALYSIS_MAX_COMPLETION_TOKENS."
        )

    if content is None:
        return ""

    if isinstance(content, str):
        return content

    return json.dumps(content, ensure_ascii=False)


def parse_gpt_json(raw: str) -> dict:
    text = raw.strip()

    if not text:
        raise ValueError("OpenAI returned an empty response")

    try:
        return json.loads(text)
    except JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")

        if start == -1 or end == -1 or start >= end:
            raise ValueError(f"OpenAI returned non-JSON content: {text[:300]!r}") from None

        try:
            return json.loads(text[start:end + 1])
        except JSONDecodeError as exc:
            raise ValueError(f"OpenAI returned invalid JSON: {text[:300]!r}") from exc

def create_msg(old: str, new: str, div: str, info: str) -> str:
    promt = """Ты — эксперт по правовому анализу нормативно-правовых актов (НПА).

    Тебе передаются:
    - old: старый НПА
    - new: новый НПА
    - info: дополнительный контекст (на него можно опираться при анализе)
    - div: структурные изменения (разделы, статьи, пункты)

    Твоя задача:
    1. Сравнить old и new МАКСИМАЛЬНО ДОТОШНО, не пропустив любое МИНОРНОЕ изменение, влоть до запятых
    2. Учитывать info как источник интерпретации
    3. Учитывать div для понимания структуры изменений
    4. Построить визуализацию «дорожки изменений» с цветовой маркировкой рисков
    5. Найти правовые основания и сослаться на релевантные НПА
    6. Сформировать структурированный список изменений

    Классификация:
    - <green> — безопасные изменения (редакционные правки, уточнения без изменения смысла)
    - <yellow> — требует проверки (изменение формулировки, возможная неоднозначность)
    - <red> — потенциальное противоречие (конфликт норм, изменение юридического смысла, противоречие здравому смыслу и законам)

    ОСОБЫЕ ТРЕБОВАНИЯ:
    - Ответ СТРОГО в JSON
    - НИКАКОГО текста вне JSON
    - НЕ использовать markdown
    - ВСЕ изменения должны быть отражены

    ТРЕБОВАНИЯ К changes:
    - Поле "changes" ОБЯЗАТЕЛЬНО
    - Это массив объектов
    - Каждый объект:
        - old — текст из старого НПА
        - new — соответствующий текст из нового НПА
        - type — один из: green / yellow / red
        - comment — краткое объяснение изменения
    - Все ключевые изменения должны быть отражены
    - НЕ дублируй полностью тексты — только релевантные фрагменты

    ТРЕБОВАНИЯ К ССЫЛКАМ:
    - Поле "links" ОБЯЗАТЕЛЬНО
    - Указывать конкретные НПА, статьи, пункты
    - Формат ссылок:
        - "Конституция РБ, ст. 12"
        - "Гражданский кодекс РБ, ст. 209"
        - "Трудовой кодекс РБ, ст. 55"
    - Если есть info — обязательно опирайся на него
    - Если прямых ссылок нет — укажи "нет прямых ссылок"

    Формат ответа:
    {{
      "comment": "Общий вывод по изменениям",
      "links": "Конституция РБ, ст. 12; ГК РБ, ст. 209",
      "changes": [
        {{
          "old": "...",
          "new": "...",
          "type": "red"/"yellow"/"green",
          "comment": "..."
        }}
      ]
    }}
    """ + f"""

    ---

    ДАННЫЕ:

    old:
    {old}

    new:
    {new}

    info:
    {info}

    div:
    {div}
    """

    return promt


def average(old: str, new: str, div: str) -> str:
    # info = get_info(f"{old}\n{new}")
    info = "test"

    promt = create_msg(old, new, div, info)
    ans = ask_gpt([{"role": "user", "content": promt}])
    data = parse_gpt_json(ans)
    return data
