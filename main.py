from fastapi import FastAPI
from models import Data, GPTResponse, NewLpa, Chat, Ans
from func import average
from chat import chat_gpt
import os

app = FastAPI()

DATA_DIR = "data_hh"
FILE_PATH = os.path.join(DATA_DIR, "lpa.txt")


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.post("/drop_json", response_model=GPTResponse)
def drop_json(data: Data):
    ans = average(data.old, data.new, data.div)
    return ans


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