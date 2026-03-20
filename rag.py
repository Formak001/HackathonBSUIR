import json
import faiss
import numpy as np
import os
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


class RAG:
    def __init__(self, data_dir="data_hh"):
        self.texts = []
        self.meta = []
        self.index = None

        self._load_files(data_dir)
        self._build_index()

    # 🔹 Загружаем ТОЛЬКО нужные файлы
    def _load_files(self, data_dir):
        files = [
            "belarus_kodeksy.json",
            "constitution_articles.json"
        ]

        for file_name in files:
            path = os.path.join(data_dir, file_name)

            if not os.path.exists(path):
                print(f"⚠️ Нет файла: {file_name}")
                continue

            with open(path, "r", encoding="utf-8") as f:
                data = json.load(f)

                if isinstance(data, list):
                    for item in data:
                        self._process_item(item, file_name)

                elif isinstance(data, dict):
                    # если вложенная структура
                    for key in data:
                        if isinstance(data[key], list):
                            for item in data[key]:
                                self._process_item(item, file_name)

    # 🔹 Обработка одной статьи
    def _process_item(self, item, source_file):
        text = (
            item.get("text")
            or item.get("content")
            or item.get("article_text")
            or ""
        )

        article = (
            item.get("article")
            or item.get("article_number")
            or ""
        )

        # определяем источник
        if "constitution" in source_file:
            source = "Конституция РБ"
        else:
            source = item.get("code", "Кодекс РБ")

        if not text.strip():
            return

        # 🔥 чанкинг
        chunks = self._split_text(text)

        for chunk in chunks:
            self.texts.append(chunk)
            self.meta.append({
                "text": chunk,
                "source": source,
                "article": article
            })

    # 🔹 чанкинг
    def _split_text(self, text, size=500, overlap=100):
        chunks = []
        i = 0
        while i < len(text):
            chunks.append(text[i:i + size])
            i += size - overlap
        return chunks
    # 🔹 embeddings
    def _embed(self, texts, batch_size=100):
        embeddings = []

        for i in range(0, len(texts), batch_size):
            batch = texts[i:i + batch_size]

            res = client.embeddings.create(
                model="text-embedding-3-small",
                input=batch
            )

            embeddings.extend([x.embedding for x in res.data])

        return np.array(embeddings).astype("float32")

    # 🔹 индекс
    def _build_index(self):
        print(f"📚 Загружено чанков: {len(self.texts)}")

        vectors = self._embed(self.texts)
        dim = vectors.shape[1]

        self.index = faiss.IndexFlatL2(dim)
        self.index.add(vectors)

    # 🔎 поиск
    def search(self, query, k=5):
        q_vec = self._embed([query])
        D, I = self.index.search(q_vec, k)

        results = []
        for idx in I[0]:
            if idx < len(self.meta):
                law = self.meta[idx]
                results.append(
                    f"{law['source']}, {law['article']}: {law['text']}"
                )

        return "\n".join(results)