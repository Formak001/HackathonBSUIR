import os
import time

from fastapi import FastAPI, HTTPException, Request
from pydantic import ValidationError
from models import (
    Ans,
    Chat,
    Data,
    DocReportRequest,
    DocReportResponse,
    GPTResponse,
    NewLpa,
)
from func import analyze_doc, average
from chat import chat_gpt

app = FastAPI()

DATA_DIR = "data_hh"
FILE_PATH = os.path.join(DATA_DIR, "lpa.txt")


@app.middleware("http")
async def add_request_timer(request: Request, call_next):
    start_time = time.perf_counter()
    response = None

    try:
        response = await call_next(request)
        return response
    finally:
        process_time = time.perf_counter() - start_time
        process_time_ms = process_time * 1000

        if response is not None:
            response.headers["X-Process-Time"] = f"{process_time:.4f}"
            response.headers["X-Process-Time-Ms"] = f"{process_time_ms:.2f}"

        print(
            f"{request.method} {request.url.path} completed in "
            f"{process_time_ms:.2f} ms"
        )


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.post("/drop_json", response_model=GPTResponse)
def drop_json(data: Data):
    try:
        ans = average(data.old, data.new, data.div)
        return GPTResponse.model_validate(ans)
    except (ValueError, ValidationError) as exc:
        print(f"/drop_json failed: {exc}")
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/doc_report", response_model=DocReportResponse)
def doc_report(data: DocReportRequest):
    try:
        ans = analyze_doc(data.doc)
        return DocReportResponse.model_validate(ans)
    except (ValueError, ValidationError) as exc:
        print(f"/doc_report failed: {exc}")
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/add_lpa")
def add_lpa(data: NewLpa):
    os.makedirs(DATA_DIR, exist_ok=True)

    with open(FILE_PATH, "a", encoding="utf-8") as f:
        f.write(data.lpa + "\n")

    return {"status": "saved"}


@app.post("/chat", response_model=Ans)
def chat(data: Chat):
    ans = chat_gpt(data.mess)
    return {"ans": ans}
