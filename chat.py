from openai_config import CHAT_MAX_COMPLETION_TOKENS, CHAT_MODEL, get_client


def chat_gpt(mess: str) -> str:
    response = get_client().chat.completions.create(
        model=CHAT_MODEL,
        max_completion_tokens=CHAT_MAX_COMPLETION_TOKENS,
        messages=[
            {"role": "user", "content": f"{mess}"}
        ]
    )

    return str(response.choices[0].message.content)
